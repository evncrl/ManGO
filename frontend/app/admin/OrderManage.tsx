import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, ActivityIndicator, TouchableOpacity, StyleSheet, Alert, Platform, Modal } from 'react-native';
import AdminSidebar from '@/components/admin/AdminSidebar';
import { Fonts, Palette } from '@/constants/theme';
import { API_URL } from '@/config/appconf';
import { Ionicons } from '@expo/vector-icons';
import axios from 'axios';

export default function OrderManage() {
    const [orders, setOrders] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [statusFilter, setStatusFilter] = useState('All');
    const [selectedOrder, setSelectedOrder] = useState<any | null>(null);
    const statuses = ['All', 'Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];

    const fetchOrders = async () => {
        setLoading(true);
        try {
            const res = await axios.get(`${API_URL}/admin/orders`, {
                headers: { 'ngrok-skip-browser-warning': 'true' }
            });
            if (res.data.success) setOrders(res.data.orders);
        } catch (err) {
            console.error("Order Fetch Error:", err);
        } finally {
            setLoading(false);
        }
    };

    const updateStatus = async (id: string, newStatus: string) => {
        try {
            const res = await axios.put(`${API_URL}/admin/orders/${id}/status`, { status: newStatus });
            if (res.data.success) {
                Alert.alert("Success", `Order is now ${newStatus}`);
                fetchOrders(); 
            }
        } catch (err) {
            Alert.alert("Error", "Failed to update status");
        }
    };

    useEffect(() => { fetchOrders(); }, []);

    const filteredOrders = statusFilter === 'All'
        ? orders
        : orders.filter(order => order.status === statusFilter);
    const completedOrders = orders.filter(order => order.status === 'Delivered').length;
    const totalRevenue = orders
        .filter(order => order.status !== 'Cancelled')
        .reduce((sum, order) => sum + (Number(order.total) || 0), 0);
    const formatCurrency = (amount: number) => `₱${(Number(amount) || 0).toLocaleString()}`;

    const exportCsv = () => {
        if (Platform.OS !== 'web' || filteredOrders.length === 0) return;

        const escapeCsv = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
        const rows = [
            ['Order ID', 'Customer Email', 'Phone', 'Address', 'Payment Method', 'Status', 'Items', 'Total', 'Created At'],
            ...filteredOrders.map(order => [
                order.id,
                order.email,
                order.phone,
                order.address,
                order.paymentMethod,
                order.status,
                (Array.isArray(order.items) ? order.items : []).map((item: any) => `${item.name} x${item.quantity}`).join('; '),
                order.total,
                order.createdAt,
            ]),
        ];
        const csv = `\uFEFF${rows.map(row => row.map(escapeCsv).join(',')).join('\r\n')}`;
        const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = `mango-orders-${new Date().toISOString().slice(0, 10)}.csv`;
        link.click();
        URL.revokeObjectURL(url);
    };

    const cancelOrder = (id: string) => {
        if (Platform.OS === 'web') {
            if (window.confirm('Cancel this order? This action will update its status.')) {
                updateStatus(id, 'Cancelled');
            }
            return;
        }

        Alert.alert('Cancel order?', 'This will mark the order as cancelled.', [
            { text: 'Keep Order', style: 'cancel' },
            { text: 'Cancel Order', style: 'destructive', onPress: () => updateStatus(id, 'Cancelled') },
        ]);
    };

    const StatusBadge = ({ status }: { status: string }) => {
        const getColors = () => {
            switch (status) {
                case 'Delivered': return { bg: '#dcfce7', text: '#166534' };
                case 'Shipped': return { bg: '#dbeafe', text: '#1e40af' };
                case 'Cancelled': return { bg: '#fee2e2', text: '#991b1b' };
                case 'Processing': return { bg: '#ffedd5', text: '#c2410c' };
                default: return { bg: '#fef3c7', text: '#854d0e' }; 
            }
        };
        const colors = getColors();
        return (
            <View style={[localStyles.badge, { backgroundColor: colors.bg }]}>
                <Text style={[localStyles.badgeText, { color: colors.text }]}>{status}</Text>
            </View>
        );
    };

    return (
        <View style={{ flex: 1, flexDirection: 'row', backgroundColor: Palette.linenWhite }}>
            <AdminSidebar />
            
            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 30 }}>
                <View style={localStyles.header}>
                    <View style={localStyles.headerCopy}>
                        <Text style={localStyles.title}>Order Management</Text>
                        <Text style={localStyles.subtitle}>Manage customer purchases and delivery status.</Text>
                    </View>
                    {Platform.OS === 'web' && (
                        <TouchableOpacity style={localStyles.exportButton} onPress={exportCsv} disabled={filteredOrders.length === 0}>
                            <Ionicons name="download-outline" size={17} color="#fff" />
                            <Text style={localStyles.exportButtonText}>Export CSV</Text>
                        </TouchableOpacity>
                    )}
                </View>

                <View style={localStyles.summaryGrid}>
                    <SummaryCard icon="receipt-outline" label="Total Orders" value={String(orders.length)} accent={Palette.warmCopper} />
                    <SummaryCard icon="time-outline" label="Pending" value={String(orders.filter(order => order.status === 'Pending').length)} accent="#b45309" />
                    <SummaryCard icon="checkmark-circle-outline" label="Delivered" value={String(completedOrders)} accent="#15803d" />
                    <SummaryCard icon="cash-outline" label="Total Revenue" value={formatCurrency(totalRevenue)} accent={Palette.mangoDark} />
                </View>

                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={localStyles.filterRow}>
                    {statuses.map(status => {
                        const active = statusFilter === status;
                        const count = status === 'All' ? orders.length : orders.filter(order => order.status === status).length;
                        return (
                            <TouchableOpacity
                                key={status}
                                onPress={() => setStatusFilter(status)}
                                style={[localStyles.filterPill, active && localStyles.filterPillActive]}
                                accessibilityRole="button"
                                accessibilityState={{ selected: active }}
                            >
                                <Text style={[localStyles.filterText, active && localStyles.filterTextActive]}>{status}</Text>
                                <Text style={[localStyles.filterCount, active && localStyles.filterTextActive]}>{count}</Text>
                            </TouchableOpacity>
                        );
                    })}
                </ScrollView>

                {loading ? (
                    <ActivityIndicator size="large" color={Palette.warmCopper} />
                ) : (
                    <View style={localStyles.tableCard}>
                        {filteredOrders.length === 0 ? (
                            <View style={localStyles.emptyState}>
                                <Ionicons name="receipt-outline" size={34} color={Palette.mutedSage} />
                                <Text style={localStyles.emptyTitle}>No customer orders found yet.</Text>
                                <Text style={localStyles.emptyDescription}>Orders matching this status will appear here.</Text>
                            </View>
                        ) : (
                            <>
                                <View style={localStyles.tableHeader}>
                                    <Text style={[localStyles.headText, { flex: 2 }]}>CUSTOMER INFO</Text>
                                    <Text style={[localStyles.headText, { flex: 2.2 }]}>ORDERED ITEMS</Text>
                                    <Text style={[localStyles.headText, { flex: 1.3 }]}>TOTAL / PAY</Text>
                                    <Text style={[localStyles.headText, { flex: 1 }]}>STATUS</Text>
                                    <Text style={[localStyles.headText, { flex: 2, textAlign: 'right' }]}>ACTIONS</Text>
                                </View>

                                {filteredOrders.map(order => (
                                    <View key={order.id} style={localStyles.tableRow}>
                                        <View style={{ flex: 2 }}>
                                            <Text style={localStyles.emailText}>{order.email}</Text>
                                            <Text style={localStyles.addressText} numberOfLines={2}>{order.address}</Text>
                                            <Text style={localStyles.phoneText}>{order.phone}</Text>
                                        </View>

                                        <View style={{ flex: 2.2 }}>
                                            {(Array.isArray(order.items) ? order.items : []).slice(0, 3).map((item: any, index: number) => (
                                                <Text key={`${item.name}-${index}`} style={localStyles.itemText} numberOfLines={1}>
                                                    {item.name} <Text style={{ fontFamily: Fonts.bold }}>x{item.quantity}</Text>
                                                </Text>
                                            ))}
                                            {(order.items?.length || 0) > 3 && <Text style={localStyles.detailText}>+{order.items.length - 3} more</Text>}
                                        </View>

                                        <View style={{ flex: 1.3 }}>
                                            <Text style={localStyles.priceText}>{formatCurrency(order.total)}</Text>
                                            <Text style={localStyles.detailText}>{order.paymentMethod || 'COD'}</Text>
                                        </View>

                                        <View style={{ flex: 1 }}>
                                            <StatusBadge status={order.status || 'Pending'} />
                                        </View>

                                        <View style={localStyles.actionCol}>
                                            <TouchableOpacity onPress={() => setSelectedOrder(order)} style={localStyles.actionBtn} accessibilityLabel="View order details">
                                                <Ionicons name="eye-outline" size={18} color={Palette.deepObsidian} />
                                            </TouchableOpacity>
                                            {order.status === 'Pending' && (
                                                <TouchableOpacity onPress={() => updateStatus(order.id, 'Shipped')} style={localStyles.actionBtn} accessibilityLabel="Mark as shipped">
                                                    <Ionicons name="bus-outline" size={18} color={Palette.warmCopper} />
                                                </TouchableOpacity>
                                            )}
                                            {order.status === 'Shipped' && (
                                                <TouchableOpacity onPress={() => updateStatus(order.id, 'Delivered')} style={localStyles.actionBtn} accessibilityLabel="Mark as delivered">
                                                    <Ionicons name="checkmark-done" size={18} color="#22c55e" />
                                                </TouchableOpacity>
                                            )}
                                            {!['Delivered', 'Cancelled'].includes(order.status) && (
                                                <TouchableOpacity onPress={() => cancelOrder(order.id)} style={localStyles.actionBtn} accessibilityLabel="Cancel order">
                                                    <Ionicons name="close-circle-outline" size={18} color="#b91c1c" />
                                                </TouchableOpacity>
                                            )}
                                        </View>
                                    </View>
                                ))}
                            </>
                        )}
                    </View>
                )}
            </ScrollView>

            <Modal visible={!!selectedOrder} transparent animationType="fade" onRequestClose={() => setSelectedOrder(null)}>
                <View style={localStyles.modalOverlay}>
                    <View style={localStyles.modalCard}>
                        <View style={localStyles.modalHeader}>
                            <View>
                                <Text style={localStyles.modalTitle}>Order Details</Text>
                                <Text style={localStyles.modalSubtitle}>Order #{selectedOrder?.id}</Text>
                            </View>
                            <TouchableOpacity onPress={() => setSelectedOrder(null)} style={localStyles.closeButton} accessibilityLabel="Close order details">
                                <Ionicons name="close" size={22} color={Palette.slate} />
                            </TouchableOpacity>
                        </View>
                        {selectedOrder && (
                            <ScrollView showsVerticalScrollIndicator={false}>
                                <View style={localStyles.detailSection}>
                                    <Text style={localStyles.sectionTitle}>Customer</Text>
                                    <Text style={localStyles.modalBodyText}>{selectedOrder.email || 'No email provided'}</Text>
                                    <Text style={localStyles.modalBodyText}>{selectedOrder.phone || 'No phone provided'}</Text>
                                </View>
                                <View style={localStyles.detailSection}>
                                    <Text style={localStyles.sectionTitle}>Shipping Address</Text>
                                    <Text style={localStyles.modalBodyText}>{selectedOrder.address || 'No address provided'}</Text>
                                </View>
                                <View style={localStyles.detailSection}>
                                    <Text style={localStyles.sectionTitle}>Payment & Status</Text>
                                    <View style={localStyles.paymentRow}>
                                        <Text style={localStyles.modalBodyText}>{selectedOrder.paymentMethod || 'COD'}</Text>
                                        <StatusBadge status={selectedOrder.status || 'Pending'} />
                                    </View>
                                </View>
                                <View style={localStyles.detailSection}>
                                    <Text style={localStyles.sectionTitle}>Ordered Items</Text>
                                    {(Array.isArray(selectedOrder.items) ? selectedOrder.items : []).map((item: any, index: number) => {
                                        const quantity = Number(item.quantity) || 0;
                                        const unitPrice = Number(item.price) || 0;
                                        return (
                                            <View key={`${item.name}-${index}`} style={localStyles.itemRow}>
                                                <View style={{ flex: 1 }}>
                                                    <Text style={localStyles.modalBodyText}>{item.name || 'Mango product'}</Text>
                                                    <Text style={localStyles.detailText}>{formatCurrency(unitPrice)} × {quantity}</Text>
                                                </View>
                                                <Text style={localStyles.itemSubtotal}>{formatCurrency(unitPrice * quantity)}</Text>
                                            </View>
                                        );
                                    })}
                                    <View style={localStyles.totalRow}>
                                        <Text style={localStyles.sectionTitle}>Order Total</Text>
                                        <Text style={localStyles.modalTotal}>{formatCurrency(selectedOrder.total)}</Text>
                                    </View>
                                </View>
                            </ScrollView>
                        )}
                    </View>
                </View>
            </Modal>
        </View>
    );
}

function SummaryCard({ icon, label, value, accent }: { icon: string; label: string; value: string; accent: string }) {
    return (
        <View style={localStyles.summaryCard}>
            <View style={[localStyles.summaryIcon, { backgroundColor: `${accent}18` }]}>
                <Ionicons name={icon as any} size={19} color={accent} />
            </View>
            <Text style={localStyles.summaryValue}>{value}</Text>
            <Text style={localStyles.summaryLabel}>{label}</Text>
        </View>
    );
}

const localStyles = StyleSheet.create({
    header: { marginBottom: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap' },
    headerCopy: { flex: 1, minWidth: 220 },
    title: { fontSize: 26, fontFamily: Fonts.bold, color: Palette.charcoalEspresso },
    subtitle: { fontSize: 13, color: Palette.slate, fontFamily: Fonts.medium, marginTop: 4 },
    exportButton: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: Palette.warmCopper, paddingHorizontal: 15, paddingVertical: 10, borderRadius: 8 },
    exportButtonText: { color: '#fff', fontFamily: Fonts.bold, fontSize: 13 },
    summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 18 },
    summaryCard: { flex: 1, minWidth: 155, backgroundColor: '#fff', borderRadius: 10, borderWidth: 1, borderColor: '#eee8e0', padding: 14 },
    summaryIcon: { width: 34, height: 34, borderRadius: 8, justifyContent: 'center', alignItems: 'center', marginBottom: 9 },
    summaryValue: { fontSize: 21, fontFamily: Fonts.bold, color: Palette.charcoalEspresso },
    summaryLabel: { fontSize: 11, fontFamily: Fonts.medium, color: Palette.slate, marginTop: 3 },
    filterRow: { flexDirection: 'row', gap: 8, paddingBottom: 14 },
    filterPill: { flexDirection: 'row', alignItems: 'center', gap: 7, borderWidth: 1, borderColor: '#e8e1d8', backgroundColor: '#fff', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 8 },
    filterPillActive: { backgroundColor: Palette.warmCopper, borderColor: Palette.warmCopper },
    filterText: { fontFamily: Fonts.semiBold, fontSize: 12, color: Palette.body },
    filterTextActive: { color: '#fff' },
    filterCount: { fontFamily: Fonts.bold, fontSize: 11, color: Palette.slate },
    tableCard: { backgroundColor: '#fff', borderRadius: 16, padding: 20, shadowColor: '#000', shadowOpacity: 0.04, elevation: 2 },
    tableHeader: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: '#eee', paddingBottom: 15 },
    headText: { fontSize: 11, fontFamily: Fonts.bold, color: Palette.slate, textTransform: 'uppercase' },
    tableRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 20, borderBottomWidth: 1, borderBottomColor: '#f8f9fa' },
    emailText: { fontSize: 14, fontFamily: Fonts.bold, color: Palette.deepObsidian },
    detailText: { fontSize: 12, color: Palette.slate, marginTop: 2 },
    addressText: { fontSize: 11, color: '#666', marginTop: 4, lineHeight: 16 },
    phoneText: { fontSize: 11, color: Palette.warmCopper, fontFamily: Fonts.medium, marginTop: 2 },
    itemText: { fontSize: 13, color: Palette.deepObsidian, fontFamily: Fonts.medium, marginBottom: 2 },
    priceText: { fontSize: 15, fontFamily: Fonts.bold, color: Palette.warmCopper },
    badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6, alignSelf: 'flex-start' },
    badgeText: { fontSize: 10, fontFamily: Fonts.bold },
    actionCol: { flex: 2, flexDirection: 'row', justifyContent: 'flex-end', gap: 6 },
    actionBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#f1f5f9', justifyContent: 'center', alignItems: 'center' },
    emptyState: { alignItems: 'center', justifyContent: 'center', paddingVertical: 44, paddingHorizontal: 20 },
    emptyTitle: { marginTop: 12, fontSize: 16, fontFamily: Fonts.bold, color: Palette.charcoalEspresso, textAlign: 'center' },
    emptyDescription: { marginTop: 6, fontSize: 13, fontFamily: Fonts.regular, color: Palette.slate, textAlign: 'center' },
    modalOverlay: { flex: 1, backgroundColor: 'rgba(28,25,23,0.5)', justifyContent: 'center', alignItems: 'center', padding: 18 },
    modalCard: { width: '100%', maxWidth: 620, maxHeight: '88%', backgroundColor: Palette.linenWhite, borderRadius: 14, padding: 22 },
    modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 },
    modalTitle: { fontSize: 20, fontFamily: Fonts.bold, color: Palette.charcoalEspresso },
    modalSubtitle: { fontSize: 12, fontFamily: Fonts.medium, color: Palette.slate, marginTop: 4 },
    closeButton: { padding: 6, borderRadius: 18, backgroundColor: '#f1ece5' },
    detailSection: { paddingVertical: 14, borderTopWidth: 1, borderTopColor: '#e9e2d9' },
    sectionTitle: { fontSize: 12, fontFamily: Fonts.bold, color: Palette.slate, textTransform: 'uppercase', marginBottom: 8 },
    modalBodyText: { fontSize: 14, fontFamily: Fonts.medium, color: Palette.deepObsidian, lineHeight: 20 },
    paymentRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    itemRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: '#eee8e0' },
    itemSubtotal: { fontSize: 14, fontFamily: Fonts.bold, color: Palette.charcoalEspresso, marginLeft: 12 },
    totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 14 },
    modalTotal: { fontSize: 18, fontFamily: Fonts.bold, color: Palette.warmCopper }
});