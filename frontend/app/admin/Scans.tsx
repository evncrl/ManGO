import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, ActivityIndicator, TouchableOpacity, Image, Modal, StyleSheet } from 'react-native';
import AdminSidebar from '@/components/admin/AdminSidebar';
import { useAdminStyles } from '@/styles/admin_styles/index.styles';
import { Fonts, Palette } from '@/constants/theme';
import { API_URL, apiFetch } from '@/config/appconf';
import { Ionicons } from '@expo/vector-icons';
import { useResponsive } from '@/utils/platform';

export default function ScansManage() {
    const styles = useAdminStyles();
    const { isSmallScreen } = useResponsive();
    const [scans, setScans] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedImg, setSelectedImg] = useState<string | null>(null);

    const fetchScans = async () => {
        setLoading(true);
        try {
            const res = await apiFetch(`${API_URL}/admin/scans/all`, {
                headers: { 'ngrok-skip-browser-warning': 'true' }
            });
            const json = await res.json();
            if (json.success) setScans(json.scans);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchScans(); }, []);

    // ✅ STRICT COLOR MAPPING: Red, Yellow, Green
    const getDynamicMetrics = (item: any) => {
        const cClass = (item.color || '').toLowerCase();
        const sSize = (item.size || '').toLowerCase();
        const sShape = (item.shape || '').toLowerCase();
        const disease = (item.disease || 'healthy').toLowerCase();
        const statusStr = (item.status || '').toLowerCase();
        const rawConf = item.confidence > 1 ? item.confidence / 100 : item.confidence;

        // 1. REJECTED = RED (Priority for rot/mold)
        if (disease === 'rot' || disease === 'mold' || statusStr === 'rejected') {
            return {
                label: 'Rejected',
                color: '#991b1b', // Dark Red
                bg: '#fee2e2'    // Light Red
            };
        }

        // 2. EXPORT READY = GREEN
        if (
            (cClass === 'greenish' && sShape === 'round' && sSize === 'large') ||
            statusStr === 'export ready' ||
            statusStr === 'export quality'
        ) {
            return {
                label: 'Export Ready',
                color: '#166534', // Dark Green
                bg: '#dcfce7'    // Light Green
            };
        }

        // 3. LOCAL MARKET = YELLOW
        if (
            (cClass === 'brownish' && sShape === 'round' && sSize === 'medium') ||
            statusStr === 'local sale' ||
            statusStr === 'local market'
        ) {
            return {
                label: 'Local Market',
                color: '#854d0e', // Dark Yellow/Brownish
                bg: '#fef3c7'    // Light Yellow
            };
        }

        // Default Average (Blue)
        return {
            label: 'Average',
            color: '#1e40af',
            bg: '#dbeafe'
        };
    };

    const exportGradeHealthyCount = scans.filter((item) => {
        const disease = String(item.disease || '').trim().toLowerCase();
        return disease === 'healthy' || getDynamicMetrics(item).label === 'Export Ready';
    }).length;
    const diseasedRejectedCount = scans.filter((item) => {
        const disease = String(item.disease || '').trim().toLowerCase();
        return (disease !== '' && disease !== 'healthy') ||
            String(item.status || '').trim().toLowerCase() === 'rejected' ||
            getDynamicMetrics(item).label === 'Rejected';
    }).length;
    const trackedTreesCount = new Set(
        scans
            .map((item) => String(item.tree_id || item.batch_name || '').trim().toLowerCase())
            .filter((treeId) => treeId && treeId !== 'unassigned tree')
    ).size;

    const summaryCards = [
        { label: 'Total Uploads', value: scans.length, icon: 'cloud-upload-outline', color: Palette.warmCopper, background: '#fff3e8' },
        { label: 'Export-Grade / Healthy', value: exportGradeHealthyCount, icon: 'checkmark-circle-outline', color: '#15803d', background: '#dcfce7' },
        { label: 'Diseased / Rejected', value: diseasedRejectedCount, icon: 'alert-circle-outline', color: '#b91c1c', background: '#fee2e2' },
        { label: 'Tracked Trees', value: trackedTreesCount, icon: 'leaf-outline', color: '#0f766e', background: '#ccfbf1' },
    ];

    const TableHeader = () => (
        <View style={localStyles.tableHeader}>
            <Text style={[localStyles.headText, { flex: 1.6 }]}>USER</Text>
            <Text style={[localStyles.headText, { flex: 1.1 }]}>VARIETY</Text>
            <Text style={[localStyles.headText, { flex: 1.5 }]}>TREE / BATCH</Text>
            <Text style={[localStyles.headText, { flex: 1.3 }]}>STATUS</Text>
            <Text style={[localStyles.headText, { flex: 1.1 }]}>DETECTION CONF.</Text>
            <Text style={[localStyles.headText, { flex: 0.5, textAlign: 'right' }]}>ACTION</Text>
        </View>
    );

    return (
        <View style={{ flex: 1, flexDirection: 'row', backgroundColor: Palette.linenWhite }}>
            <AdminSidebar />

            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 30 }}>
                <View style={styles.header}>
                    <Text style={styles.title}>Scan Records</Text>
                    <Text style={{ fontFamily: Fonts.medium, color: Palette.slate }}>Trees, mango classifications, and mobile uploads.</Text>
                </View>

                <View style={[localStyles.summaryGrid, { gap: isSmallScreen ? 8 : 12 }]}>
                    {summaryCards.map((card) => (
                        <View key={card.label} style={localStyles.summaryCard}>
                            <View style={[localStyles.summaryIcon, { backgroundColor: card.background }]}>
                                <Ionicons name={card.icon as any} size={19} color={card.color} />
                            </View>
                            <Text style={localStyles.summaryValue}>{card.value}</Text>
                            <Text style={localStyles.summaryLabel}>{card.label}</Text>
                        </View>
                    ))}
                </View>

                <View style={styles.card}>
                    {loading ? (
                        <ActivityIndicator color={Palette.warmCopper} style={{ margin: 20 }} />
                    ) : scans.length === 0 ? (
                        <View style={localStyles.emptyState}>
                            <Ionicons name="leaf-outline" size={34} color={Palette.mutedSage} />
                            <Text style={localStyles.emptyTitle}>No mango scan records found yet.</Text>
                            <Text style={localStyles.emptyDescription}>Uploads from the mobile app will appear here.</Text>
                        </View>
                    ) : (
                        <>
                        <TableHeader />
                        {scans.map((item) => {
                            let humanConfidence = item.confidence;

                            if (humanConfidence > 100) {
                                humanConfidence = humanConfidence / 100;
                            }

                            humanConfidence = Number(humanConfidence).toFixed(1);
                            const dynamic = getDynamicMetrics(item);
                            return (
                                <View key={item.id} style={localStyles.tableRow}>
                                    <View style={{ flex: 1.6 }}>
                                        <Text style={localStyles.userName}>{item.username}</Text>
                                        <Text style={localStyles.dateText}>{new Date(item.createdAt).toLocaleDateString()}</Text>
                                    </View>
                                    <Text style={[localStyles.cellText, { flex: 1.1 }]}>{item.variety}</Text>

                                    <Text style={[localStyles.cellText, { flex: 1.5 }]} numberOfLines={2}>
                                        {item.tree_id || item.batch_name || 'Unassigned Tree'}
                                    </Text>

                                    <View style={{ flex: 1.3 }}>
                                        <View style={[localStyles.badge, { backgroundColor: dynamic.bg }]}>
                                            <Text style={[localStyles.badgeText, { color: dynamic.color }]}>
                                                {dynamic.label}
                                            </Text>
                                        </View>
                                    </View>

                                    {/* ✅ Confidence Color Sync */}
                                    <Text style={[
                                        localStyles.cellText,
                                        {
                                            flex: 1.1,
                                            color: humanConfidence >= 70 ? '#166534' : Palette.charcoalEspresso,
                                            fontFamily: Fonts.bold
                                        }
                                    ]}>
                                        {humanConfidence}%
                                    </Text>

                                    <TouchableOpacity
                                        style={{ flex: 0.5, alignItems: 'flex-end' }}
                                        onPress={() => setSelectedImg(item.image_url)}
                                    >
                                        <Ionicons name="image-outline" size={22} color={Palette.warmCopper} />
                                    </TouchableOpacity>
                                </View>
                            );
                        })}
                        </>
                    )}
                </View>
            </ScrollView>

            <Modal visible={!!selectedImg} transparent animationType="fade">
                <View style={localStyles.modalOverlay}>
                    <TouchableOpacity style={localStyles.closeArea} onPress={() => setSelectedImg(null)} />
                    <View style={localStyles.imageContainer}>
                        <Image source={{ uri: selectedImg || '' }} style={localStyles.fullImg} resizeMode="contain" />
                        <TouchableOpacity style={localStyles.closeBtn} onPress={() => setSelectedImg(null)}>
                            <Ionicons name="close-circle" size={40} color="#fff" />
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </View>
    );
}

const localStyles = StyleSheet.create({
    summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 18 },
    summaryCard: { flex: 1, minWidth: 150, backgroundColor: Palette.surface, borderRadius: 10, padding: 14, borderWidth: 1, borderColor: Palette.border },
    summaryIcon: { width: 34, height: 34, borderRadius: 8, justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
    summaryValue: { fontSize: 22, fontFamily: Fonts.bold, color: Palette.deepObsidian },
    summaryLabel: { fontSize: 11, fontFamily: Fonts.medium, color: Palette.slate, marginTop: 2 },
    tableHeader: { flexDirection: 'row', paddingBottom: 15, borderBottomWidth: 1, borderBottomColor: '#eee', paddingHorizontal: 10 },
    headText: { fontSize: 12, fontFamily: Fonts.bold, color: Palette.slate },
    tableRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 15, borderBottomWidth: 1, borderBottomColor: '#f8f9fa', paddingHorizontal: 10 },
    emptyState: { alignItems: 'center', justifyContent: 'center', paddingVertical: 44, paddingHorizontal: 20 },
    emptyTitle: { marginTop: 12, fontFamily: Fonts.bold, fontSize: 16, color: Palette.deepObsidian, textAlign: 'center' },
    emptyDescription: { marginTop: 6, fontFamily: Fonts.regular, fontSize: 13, lineHeight: 19, color: Palette.slate, textAlign: 'center' },
    userName: { fontSize: 14, fontFamily: Fonts.bold, color: Palette.deepObsidian },
    dateText: { fontSize: 11, color: Palette.slate, marginTop: 2 },
    cellText: { fontSize: 13, fontFamily: Fonts.medium, color: Palette.charcoalEspresso },
    badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6, alignSelf: 'flex-start' },
    badgeText: { fontSize: 11, fontFamily: Fonts.bold },
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center', alignItems: 'center' },
    closeArea: { position: 'absolute', width: '100%', height: '100%' },
    imageContainer: { width: '80%', height: '80%', justifyContent: 'center', alignItems: 'center' },
    fullImg: { width: '100%', height: '100%', borderRadius: 12 },
    closeBtn: { position: 'absolute', top: -50, right: 0 }
});
