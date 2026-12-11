from flask import Blueprint, request, jsonify
import uuid
import datetime # ✅ Import para sa timestamp
from bson import ObjectId
from db import get_db, orders_collection # ✅ IMPORT MO ITO PARA MA-SAVE SA DB
from utils.pdf_utils import generate_receipt_pdf
from handlers.email_handler import send_checkout_email

bp = Blueprint('transaction', __name__)

@bp.route("/checkout", methods=["POST"])
def checkout():
    data = request.get_json(silent=True) or {}
    if not isinstance(data, dict):
        return jsonify({"error": "Request body must be an object"}), 400
    print(f"DEBUG: Received data -> {data}")
    
    email = data.get('email')
    items = data.get('items')
    total = data.get('total')
    address = data.get('address')
    phone = data.get('phone')
    payment_method = data.get('paymentMethod')

    if not email or not isinstance(items, list) or not items or total is None:
        return jsonify({"error": "Missing data"}), 400

    order_items = []
    requested_quantities = {}
    for item in items:
        if not isinstance(item, dict):
            return jsonify({"error": "Each order item must be an object"}), 400

        raw_product_id = item.get('product_id') or item.get('productId') or item.get('id') or item.get('_id')
        if not raw_product_id or not ObjectId.is_valid(str(raw_product_id)):
            return jsonify({"error": "Each order item must include a valid product ID"}), 400

        quantity = item.get('quantity')
        if isinstance(quantity, bool) or not isinstance(quantity, int) or quantity <= 0:
            return jsonify({"error": "Item quantities must be positive integers"}), 400

        product_id = str(ObjectId(str(raw_product_id)))
        requested_quantities[product_id] = requested_quantities.get(product_id, 0) + quantity
        order_items.append({**item, 'product_id': product_id})

    try:
        transaction_id = str(uuid.uuid4())

        # Reserve each product atomically so concurrent checkouts cannot oversell.
        products_col = get_db()['products']
        reserved_products = []

        def restore_reservations():
            for reserved_id, reserved_quantity in reserved_products:
                try:
                    products_col.update_one(
                        {'_id': ObjectId(reserved_id)},
                        {'$inc': {'stock': reserved_quantity}}
                    )
                except Exception as rollback_error:
                    print(f"[DB] Failed to roll back stock reservation: {rollback_error}")

        try:
            for product_id, quantity in requested_quantities.items():
                product_oid = ObjectId(product_id)
                result = products_col.update_one(
                    {'_id': product_oid, 'stock': {'$gte': quantity}},
                    {'$inc': {'stock': -quantity}}
                )
                if result.matched_count == 0:
                    product = products_col.find_one({'_id': product_oid}, {'name': 1, 'stock': 1})
                    restore_reservations()
                    if not product:
                        return jsonify({"error": "A product in your cart is no longer available"}), 404
                    return jsonify({
                        "error": f"Insufficient stock for {product.get('name', 'product')}. Available: {product.get('stock', 0)}"
                    }), 409
                reserved_products.append((product_id, quantity))

            order_payload = {
                "transaction_id": transaction_id,
                "email": email,
                "items": order_items,
                "total": total,
                "address": address,
                "phone": phone,
                "paymentMethod": payment_method,
                "status": "Pending", # Default status para sa Admin Manage
                "created_at": datetime.datetime.utcnow().isoformat() # ✅ Standard underscore format
            }
            orders_collection.insert_one(order_payload)
            print(f"[DB] Order saved successfully for: {email}")
        except Exception:
            restore_reservations()
            raise

        try:
            pdf_bytes = generate_receipt_pdf(order_items, total, transaction_id)
            sent = send_checkout_email(
                user_email=email,
                user_name=email,
                items=order_items,
                total=total,
                transaction_id=transaction_id,
                pdf_bytes=pdf_bytes,
                address=address,
                phone=phone,
                payment_method=payment_method
            )
            if not sent:
                print("Warning: Email notification failed, but order was saved to DB.")
        except Exception as email_error:
            print(f"Warning: Order saved but receipt notification failed: {email_error}")

        return jsonify({
            "success": True,
            "transaction_id": transaction_id,
            "amount": total,
            "email": email
        })

    except Exception as e:
        print("Checkout error:", str(e))
        return jsonify({"success": False, "message": str(e)}), 500
    
@bp.route("/orders/user/<email>", methods=["GET", "OPTIONS"])
def get_user_orders(email):
    """Fetch orders for a specific user to show status"""
    if request.method == "OPTIONS":
        return '', 200
    try:
        # Kunin ang orders na tumutugma sa email ng user, pinakabago sa taas
        orders = list(orders_collection.find({"email": email}).sort("created_at", -1))
        
        for o in orders:
            o["_id"] = str(o["_id"]) # Convert ObjectId to string para sa JSON
            
        return jsonify({
            "success": True, 
            "orders": orders
        }), 200
    except Exception as e:
        print(f"Error fetching user orders: {e}")
        return jsonify({"success": False, "error": str(e)}), 500