import React, { useEffect, useState } from 'react';
import { Picker } from '@react-native-picker/picker';
import { 
  View, 
  Text, 
  TextInput, 
  TouchableOpacity, 
  ActivityIndicator, 
  Alert, 
  StyleSheet, 
  Platform, 
  ScrollView,
  StatusBar,
  Image,
  Modal,
  useWindowDimensions,
} from 'react-native';
import AdminSidebar from '../../components/admin/AdminSidebar';
import { useAdminStyles } from '@/styles/admin_styles/index.styles';
import { useResponsive } from '@/utils/platform';
import { Fonts, Palette } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { API_URL, apiFetch } from '@/config/appconf';

interface Product {
  _id: string;
  name: string;
  category: string;
  price: number;
  description: string;
  image: string;
  stock: number;
  isNew?: boolean;
}

export default function ProductManagement() {
  const styles = useAdminStyles();
  const { isWeb, isSmallScreen } = useResponsive();
  const { width } = useWindowDimensions();
  const isWideForm = width >= 720;
  const [sidebarVisible, setSidebarVisible] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [restockProduct, setRestockProduct] = useState<Product | null>(null);
  const [restockAmount, setRestockAmount] = useState('10');
  const [inventorySearch, setInventorySearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [form, setForm] = useState({ 
    name: '', 
    category: '', 
    price: '', 
    stock: '0',
    description: '', 
    image: '', 
    isNew: false 
  });

  const categories = ["Jams", "Candy", "Chips", "Cookies", "Pickles", "Condiments", "Fresh fruits"];
  const inventoryCategories = ['All', 'Jams', 'Candy', 'Chips', 'Cookies'];

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const res = await apiFetch(`${API_URL}/shop/products`, {
        headers: { 'ngrok-skip-browser-warning': 'true' }
      });
      const data = await res.json();
      if (data.success && data.products) {
        setProducts(data.products);
      }
    } catch (err) {
      console.error('Fetch Error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchProducts(); }, []);

  const visibleProducts = products.filter((product) => {
    const matchesName = product.name.toLowerCase().includes(inventorySearch.trim().toLowerCase());
    const matchesCategory = categoryFilter === 'All' || product.category === categoryFilter;
    return matchesName && matchesCategory;
  });
  const lowOrOutOfStockCount = products.filter((product) => (product.stock ?? 0) <= 5).length;

  const exportInventoryCsv = () => {
    if (!isWeb || visibleProducts.length === 0) return;
    const escapeCsv = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const rows = [
      ['Product', 'Category', 'Price', 'Stock', 'Description'],
      ...visibleProducts.map((product) => [
        product.name,
        product.category,
        product.price,
        product.stock ?? 0,
        product.description,
      ]),
    ];
    const csv = `\uFEFF${rows.map((row) => row.map(escapeCsv).join(',')).join('\r\n')}`;
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `mango-inventory-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleSubmit = async () => {
    if (!form.name.trim() || !form.category || !form.price.trim() || (!editId && !form.stock.trim())) {
      Alert.alert('Validation', 'Name, category, price, and initial stock are required.');
      return;
    }
    if (!Number.isFinite(Number(form.price)) || Number(form.price) < 0 || (!editId && (!Number.isInteger(Number(form.stock)) || Number(form.stock) < 0))) {
      Alert.alert('Validation', 'Enter a valid non-negative price and whole-number stock.');
      return;
    }
    setLoading(true);
    try {
      const method = editId ? 'PUT' : 'POST';
      const url = editId ? `${API_URL}/shop/products/${editId}` : `${API_URL}/shop/products`;
      
      const payload = {
        name: form.name,
        category: form.category,
        price: Number(form.price),
        ...(!editId ? { stock: Number(form.stock) } : {}),
        description: form.description,
        image_url: form.image, 
        isNew: form.isNew
      };

      const res = await apiFetch(url, {
        method,
        headers: { 
          'Content-Type': 'application/json',
          'ngrok-skip-browser-warning': 'true' 
        },
        body: JSON.stringify(payload),
      });
      
      const data = await res.json();
      if (data.success || data.id) { 
        fetchProducts();
        setForm({ name: '', category: '', price: '', stock: '0', description: '', image: '', isNew: false });
        setEditId(null);
        Alert.alert('Success', 'Inventory updated successfully!');
      }
    } catch (err) {
      Alert.alert('Error', 'Server connection failed');
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (product: Product) => {
    setForm({
      name: product.name,
      category: product.category,
      price: String(product.price),
      stock: String(product.stock ?? 0),
      description: product.description,
      image: product.image,
      isNew: product.isNew ?? false
    });
    setEditId(product._id);
    if (isWeb) window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRestock = async () => {
    const quantity = Number(restockAmount);
    if (!restockProduct || !Number.isInteger(quantity) || quantity <= 0) {
      Alert.alert('Invalid quantity', 'Enter a positive whole number to restock.');
      return;
    }

    setLoading(true);
    try {
      const response = await apiFetch(`${API_URL}/shop/products/${restockProduct._id}/stock`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'ngrok-skip-browser-warning': 'true',
        },
        body: JSON.stringify({ quantity }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Restock failed');
      }
      setRestockProduct(null);
      await fetchProducts();
    } catch (error) {
      Alert.alert('Restock failed', error instanceof Error ? error.message : 'Server connection failed');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = (id: string) => {
    const performDelete = async () => {
      setLoading(true);
      try {
        const res = await apiFetch(`${API_URL}/shop/products/${id}`, {
          method: 'DELETE',
          headers: { 
            'ngrok-skip-browser-warning': 'true',
            'Accept': 'application/json'
          }
        });
        const data = await res.json();
        if (data.success) {
          if (Platform.OS !== 'web') Alert.alert('Success', 'Product removed');
          fetchProducts();
        }
      } catch (err) {
        console.error("Delete Error:", err);
      } finally {
        setLoading(false);
      }
    };

    // ✅ FIXED: Support para sa Web confirmation
    if (Platform.OS === 'web') {
      if (window.confirm("Are you sure you want to remove this product?")) {
        performDelete();
      }
    } else {
      Alert.alert('Confirm Delete', 'Remove this product?', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: performDelete }
      ]);
    }
  };

  const TableHeader = () => (
    <View style={localStyles.tableHeader}>
      <Text style={[localStyles.columnHeader, { flex: 1.5 }]}>PRODUCT</Text>
      <Text style={[localStyles.columnHeader, { flex: 1 }]}>CATEGORY</Text>
      <Text style={[localStyles.columnHeader, { flex: 0.8 }]}>PRICE</Text>
      <Text style={[localStyles.columnHeader, { flex: 0.9 }]}>STOCK</Text>
      <Text style={[localStyles.columnHeader, { flex: 1.6 }]}>DESCRIPTION</Text>
      <Text style={[localStyles.columnHeader, { flex: 1.5, textAlign: 'right' }]}>ACTIONS</Text>
    </View>
  );

  return (
    <View style={{ flex: 1, flexDirection: (isSmallScreen || !isWeb) ? 'column' : 'row', backgroundColor: Palette.linenWhite }}>
      <StatusBar barStyle="dark-content" />
      
      <AdminSidebar isVisible={sidebarVisible} onClose={() => setSidebarVisible(false)} />

      {sidebarVisible && (isSmallScreen || !isWeb) && (
        <TouchableOpacity style={localStyles.overlay} activeOpacity={1} onPress={() => setSidebarVisible(false)} />
      )}

      <View style={{ flex: 1 }}>
        <ScrollView 
          style={styles.container} 
          contentContainerStyle={(isSmallScreen || !isWeb) ? undefined : { paddingBottom: 40, paddingHorizontal: 24 }}
          showsVerticalScrollIndicator={false}
        >
          {(isSmallScreen || !isWeb) && (
            <View style={localStyles.mobileHeader}>
              <TouchableOpacity onPress={() => setSidebarVisible(true)}>
                <Ionicons name="menu" size={32} color={Palette.deepObsidian} />
              </TouchableOpacity>
              <Text style={localStyles.mobileTitle}>Inventory Panel</Text>
              <View style={{ width: 32 }} />
            </View>
          )}

          <View style={styles.header}>
            <Text style={styles.title}>Product Management</Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>{editId ? '📝 Edit Existing Item' : 'Add New Product Item'}</Text>
            <View style={localStyles.formGrid}>
              <View style={[localStyles.formRow, !isWideForm && localStyles.formColumn]}>
                <View style={localStyles.formField}>
                  <Text style={localStyles.fieldLabel}>Product Name*</Text>
                  <TextInput
                    placeholder="Enter product name"
                    value={form.name}
                    onChangeText={v => setForm(f => ({ ...f, name: v }))}
                    style={localStyles.input}
                  />
                </View>
                <View style={localStyles.formField}>
                  <Text style={localStyles.fieldLabel}>Category*</Text>
                  <View style={localStyles.pickerWrapper}>
                    <Picker selectedValue={form.category} onValueChange={(v) => setForm(f => ({ ...f, category: v }))} style={localStyles.picker}>
                      <Picker.Item label="Select category" value="" />
                      {categories.map(cat => <Picker.Item key={cat} label={cat} value={cat} />)}
                    </Picker>
                  </View>
                </View>
              </View>
              <View style={[localStyles.formRow, !isWideForm && localStyles.formColumn]}>
                <View style={[localStyles.formField, editId && localStyles.formFieldFull]}>
                  <Text style={localStyles.fieldLabel}>Price (₱)*</Text>
                  <TextInput
                    placeholder="0.00"
                    value={form.price}
                    onChangeText={v => setForm(f => ({ ...f, price: v }))}
                    keyboardType="decimal-pad"
                    style={localStyles.input}
                  />
                </View>
                {!editId && (
                  <View style={localStyles.formField}>
                    <Text style={localStyles.fieldLabel}>Initial Stock*</Text>
                    <TextInput
                      placeholder="Enter starting quantity"
                      value={form.stock}
                      onChangeText={value => setForm(current => ({ ...current, stock: value.replace(/[^0-9]/g, '') }))}
                      keyboardType="number-pad"
                      style={localStyles.input}
                    />
                  </View>
                )}
              </View>
              <View style={localStyles.formFieldFull}>
                <Text style={localStyles.fieldLabel}>Description</Text>
                <TextInput
                  placeholder="Add product details"
                  value={form.description}
                  onChangeText={v => setForm(f => ({ ...f, description: v }))}
                  style={[localStyles.input, { height: 60 }]}
                  multiline
                />
              </View>
              <TouchableOpacity onPress={handleSubmit} style={[styles.retryBtn, { width: '100%' }]} disabled={loading}>
                {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.retryBtnText}>{editId ? 'Apply Changes' : 'Add to Inventory'}</Text>}
              </TouchableOpacity>
              {editId && (
                <TouchableOpacity onPress={() => {setEditId(null); setForm({name:'', category:'', price:'', stock:'0', description:'', image:'', isNew:false})}}>
                   <Text style={{textAlign: 'center', marginTop: 12, color: Palette.slate, fontFamily: Fonts.medium}}>Cancel Editing</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          <View style={[styles.card, { marginTop: 10 }]}>
            <Text style={styles.cardTitle}>Live Inventory Dashboard</Text>

            <View style={localStyles.inventoryToolbar}>
              <View style={localStyles.inventorySummary}>
                <View style={localStyles.summaryBadge}>
                  <Text style={localStyles.summaryCount}>{products.length}</Text>
                  <Text style={localStyles.summaryLabel}>Total Products</Text>
                </View>
                <View style={localStyles.summaryBadge}>
                  <Text style={[localStyles.summaryCount, { color: lowOrOutOfStockCount ? '#c2410c' : '#15803d' }]}>{lowOrOutOfStockCount}</Text>
                  <Text style={localStyles.summaryLabel}>Low / Out of Stock</Text>
                </View>
              </View>
              {isWeb && (
                <TouchableOpacity style={localStyles.exportButton} onPress={exportInventoryCsv} disabled={visibleProducts.length === 0}>
                  <Ionicons name="download-outline" size={17} color="#fff" />
                  <Text style={localStyles.exportButtonText}>Export CSV</Text>
                </TouchableOpacity>
              )}
            </View>

            <View style={[localStyles.inventoryControls, !isWideForm && localStyles.inventoryControlsStacked]}>
              <View style={localStyles.searchBar}>
                <Ionicons name="search-outline" size={17} color={Palette.slate} />
                <TextInput
                  value={inventorySearch}
                  onChangeText={setInventorySearch}
                  placeholder="Search product name"
                  placeholderTextColor={Palette.slate}
                  style={localStyles.searchInput}
                  autoCapitalize="none"
                />
                {!!inventorySearch && (
                  <TouchableOpacity onPress={() => setInventorySearch('')} accessibilityLabel="Clear product search">
                    <Ionicons name="close-circle" size={17} color={Palette.slate} />
                  </TouchableOpacity>
                )}
              </View>
              <View style={localStyles.categoryPills}>
                {inventoryCategories.map(category => {
                  const selected = categoryFilter === category;
                  return (
                    <TouchableOpacity
                      key={category}
                      onPress={() => setCategoryFilter(category)}
                      style={[localStyles.categoryPill, selected && localStyles.categoryPillSelected]}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                    >
                      <Text style={[localStyles.categoryPillText, selected && localStyles.categoryPillTextSelected]}>{category}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
            
            {!isSmallScreen && isWeb ? (
              <View style={localStyles.tableContainer}>
                {visibleProducts.length === 0 ? (
                  <View style={localStyles.emptyInventory}>
                    <Ionicons name="cube-outline" size={30} color={Palette.mutedSage} />
                    <Text style={localStyles.emptyInventoryText}>No products match these filters.</Text>
                  </View>
                ) : (
                  <>
                  <TableHeader />
                  {visibleProducts.map((item) => {
                    const stock = item.stock ?? 0;
                    const stockLabel = stock === 0 ? 'Out of Stock' : stock <= 5 ? 'Low Stock' : 'In Stock';
                    const stockStyle = stock === 0 ? localStyles.stockOut : stock <= 5 ? localStyles.stockLow : localStyles.stockAvailable;
                    return <View key={item._id} style={localStyles.tableRow}>
                      <View style={{ flex: 1.5, flexDirection: 'row', alignItems: 'center' }}>
                         <View style={localStyles.tableImgPlaceholder}>
                            <Ionicons name="cube-outline" size={18} color={Palette.slate} />
                         </View>
                         <Text style={localStyles.tableCellName}>{item.name}</Text>
                      </View>

                      <Text style={[localStyles.tableCellText, { flex: 1 }]}>{item.category}</Text>

                      <Text style={[localStyles.tableCellPrice, { flex: 0.8 }]}>₱{item.price}</Text>

                      <View style={{ flex: 0.9 }}>
                        <Text style={[localStyles.stockBadge, stockStyle]}>{stock} · {stockLabel}</Text>
                      </View>

                      <Text style={[localStyles.tableCellText, { flex: 1.6 }]} numberOfLines={1}>{item.description}</Text>

                      <View style={[localStyles.tableCellActions, { flex: 1.5 }]}>
                        <TouchableOpacity onPress={() => { setRestockProduct(item); setRestockAmount('10'); }} style={localStyles.iconBtn} accessibilityLabel={`Restock ${item.name}`}>
                          <Ionicons name="add-circle-outline" size={18} color="#15803d" />
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => handleEdit(item)} style={localStyles.iconBtn}>
                          <Ionicons name="pencil" size={18} color="#2196f3" />
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => handleDelete(item._id)} style={localStyles.iconBtn}>
                          <Ionicons name="trash" size={18} color="#f44336" />
                        </TouchableOpacity>
                      </View>
                    </View>;
                  })}
                  </>
                )}
              </View>
            ) : (
              visibleProducts.length === 0 ? (
                <View style={localStyles.emptyInventory}>
                  <Ionicons name="cube-outline" size={30} color={Palette.mutedSage} />
                  <Text style={localStyles.emptyInventoryText}>No products match these filters.</Text>
                </View>
              ) : visibleProducts.map((item) => (
                <View key={item._id} style={styles.userRow}>
                  <View style={styles.userInfo}>
                    <Text style={styles.userName}>{item.name}</Text>
                    <Text style={styles.userEmail}>{item.category} • ₱{item.price}</Text>
                    <Text style={[localStyles.mobileStock, (item.stock ?? 0) <= 0 ? localStyles.mobileStockOut : (item.stock ?? 0) <= 5 ? localStyles.mobileStockLow : localStyles.mobileStockAvailable]}>
                      {(item.stock ?? 0) <= 0 ? 'Out of Stock' : `Stock: ${item.stock}`}
                    </Text>
                  </View>
                  <View style={styles.userActions}>
                    <TouchableOpacity onPress={() => { setRestockProduct(item); setRestockAmount('10'); }} style={localStyles.editBtn}>
                      <Text style={localStyles.editBtnText}>Restock</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => handleEdit(item)} style={localStyles.editBtn}>
                      <Text style={localStyles.editBtnText}>Edit</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => handleDelete(item._id)} style={styles.deleteBtn}>
                      <Text style={styles.deleteBtnText}>Delete</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))
            )}
          </View>
        </ScrollView>
      </View>

      <Modal visible={!!restockProduct} transparent animationType="fade" onRequestClose={() => setRestockProduct(null)}>
        <View style={localStyles.modalOverlay}>
          <View style={localStyles.modalContent}>
            <Text style={localStyles.modalTitle}>Restock {restockProduct?.name}</Text>
            <TextInput
              value={restockAmount}
              onChangeText={value => setRestockAmount(value.replace(/[^0-9]/g, ''))}
              keyboardType="number-pad"
              placeholder="Quantity to add"
              style={localStyles.input}
              autoFocus
            />
            <View style={localStyles.modalActions}>
              <TouchableOpacity onPress={() => setRestockProduct(null)} style={[localStyles.editBtn, localStyles.modalAction]}>
                <Text style={localStyles.editBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleRestock} disabled={loading} style={[localStyles.restockBtn, localStyles.modalAction]}>
                <Text style={localStyles.restockBtnText}>{loading ? 'Saving...' : 'Add Stock'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const localStyles = StyleSheet.create({
  tableContainer: { width: '100%', marginTop: 10 },
  tableHeader: {
    flexDirection: 'row',
    paddingVertical: 12,
    paddingHorizontal: 15,
    backgroundColor: '#f1f5f9',
    borderRadius: 8,
    marginBottom: 8,
  },
  columnHeader: {
    fontSize: 12,
    fontFamily: Fonts.bold,
    color: '#64748b',
    letterSpacing: 0.5,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  tableCellName: { fontSize: 14, fontFamily: Fonts.semiBold, color: '#1e293b', marginLeft: 10 },
  tableCellText: { fontSize: 14, color: '#64748b', fontFamily: Fonts.medium },
  tableCellPrice: { fontSize: 14, color: '#059669', fontFamily: Fonts.bold },
  tableCellActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  stockBadge: { alignSelf: 'flex-start', overflow: 'hidden', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 5, fontSize: 11, fontFamily: Fonts.bold },
  stockOut: { backgroundColor: '#fee2e2', color: '#b91c1c' },
  stockLow: { backgroundColor: '#ffedd5', color: '#c2410c' },
  stockAvailable: { backgroundColor: '#dcfce7', color: '#15803d' },
  mobileStock: { marginTop: 5, fontFamily: Fonts.bold, fontSize: 12 },
  mobileStockOut: { color: '#b91c1c' },
  mobileStockLow: { color: '#c2410c' },
  mobileStockAvailable: { color: '#15803d' },
  restockBtn: { paddingHorizontal: 10, paddingVertical: 8, borderRadius: 6, backgroundColor: '#dcfce7', alignItems: 'center' },
  restockBtnText: { color: '#15803d', fontFamily: Fonts.bold, fontSize: 12 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalContent: { width: '100%', maxWidth: 420, backgroundColor: '#fff', borderRadius: 12, padding: 22 },
  modalTitle: { fontSize: 18, fontFamily: Fonts.bold, color: Palette.deepObsidian, marginBottom: 16 },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  modalAction: { minWidth: 100 },
  tableImgPlaceholder: { width: 32, height: 32, borderRadius: 6, backgroundColor: '#e2e8f0', alignItems: 'center', justifyContent: 'center' },
  iconBtn: { padding: 8, borderRadius: 6, backgroundColor: '#f8fafc' },
  formGrid: { width: '100%' },
  formRow: { flexDirection: 'row', gap: 16 },
  formColumn: { flexDirection: 'column', gap: 0 },
  formField: { flex: 1, minWidth: 0 },
  formFieldFull: { width: '100%' },
  fieldLabel: { fontSize: 12, fontFamily: Fonts.semiBold, color: Palette.body, marginBottom: 6 },
  input: {
    backgroundColor: '#f8f9fa',
    borderWidth: 1,
    borderColor: '#e9ecef',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    fontFamily: Fonts.medium,
  },
  inventoryToolbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginTop: 14, marginBottom: 12 },
  inventorySummary: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  summaryBadge: { flexDirection: 'row', alignItems: 'baseline', gap: 6, backgroundColor: '#fffaf4', borderWidth: 1, borderColor: '#eee4d8', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 7 },
  summaryCount: { fontSize: 14, fontFamily: Fonts.bold, color: Palette.deepObsidian },
  summaryLabel: { fontSize: 10, fontFamily: Fonts.medium, color: Palette.slate },
  exportButton: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: Palette.warmCopper, paddingHorizontal: 13, paddingVertical: 9, borderRadius: 8 },
  exportButtonText: { color: '#fff', fontFamily: Fonts.bold, fontSize: 12 },
  inventoryControls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 8 },
  inventoryControlsStacked: { flexDirection: 'column', alignItems: 'stretch' },
  searchBar: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 40, flex: 1, minWidth: 190, borderWidth: 1, borderColor: '#e8e1d8', borderRadius: 8, backgroundColor: '#fff', paddingHorizontal: 10 },
  searchInput: { flex: 1, minWidth: 0, paddingVertical: 8, fontFamily: Fonts.medium, fontSize: 13, color: Palette.deepObsidian, outlineStyle: 'none' as any },
  categoryPills: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  categoryPill: { alignSelf: 'flex-start', borderWidth: 1, borderColor: '#e8e1d8', backgroundColor: '#fff', borderRadius: 16, paddingHorizontal: 10, paddingVertical: 6 },
  categoryPillSelected: { backgroundColor: Palette.warmCopper, borderColor: Palette.warmCopper },
  categoryPillText: { fontSize: 11, fontFamily: Fonts.semiBold, color: Palette.body },
  categoryPillTextSelected: { color: '#fff' },
  emptyInventory: { minHeight: 150, alignItems: 'center', justifyContent: 'center', padding: 24 },
  emptyInventoryText: { marginTop: 8, fontFamily: Fonts.medium, fontSize: 13, color: Palette.slate, textAlign: 'center' },
  pickerWrapper: {
    backgroundColor: '#f8f9fa',
    borderWidth: 1,
    borderColor: '#e9ecef',
    borderRadius: 12,
    marginBottom: 12,
    overflow: 'hidden',
  },
  picker: { height: 50, width: '100%' },
  editBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, backgroundColor: '#e3f2fd', borderWidth: 1, borderColor: '#2196f3' },
  editBtnText: { color: '#2196f3', fontFamily: Fonts.bold, fontSize: 13 },
  mobileHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 15, marginBottom: 20 },
  mobileTitle: { fontSize: 18, fontFamily: Fonts.bold, color: Palette.deepObsidian },
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 999 }
});