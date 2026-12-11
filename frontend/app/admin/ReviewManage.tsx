import React, { useState, useEffect } from 'react';
import { 
    View, Text, FlatList, StyleSheet, ActivityIndicator, 
    RefreshControl, TouchableOpacity, Alert, Platform, TextInput
} from 'react-native';
import AdminSidebar from '../../components/admin/AdminSidebar';
import { API_URL } from '@/config/appconf';
import { Fonts, Palette } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import axios from 'axios';

export default function ReviewManage() {
    const [reviews, setReviews] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [ratingFilter, setRatingFilter] = useState<number | null>(null);
    const [searchQuery, setSearchQuery] = useState('');

    const fetchReviews = async () => {
        try {
            const res = await axios.get(`${API_URL}/admin/reviews`, {
                headers: { 'ngrok-skip-browser-warning': 'true' }
            });
            if (res.data.success) {
                setReviews(res.data.reviews);
            }
        } catch (err) {
            console.error("Fetch Reviews Error:", err);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    // ✅ FIXED DELETE LOGIC: Support for Web & Mobile
    const deleteReview = async (id: string) => {
        const performDelete = async () => {
            try {
                const res = await axios.delete(`${API_URL}/admin/reviews/${id}`);
                if (res.data.success) {
                    if (Platform.OS !== 'web') Alert.alert("Success", "Review removed.");
                    setReviews(prev => prev.filter(r => r.id !== id));
                }
            } catch (err) {
                console.error("Delete Error:", err);
                if (Platform.OS !== 'web') Alert.alert("Error", "Could not delete review.");
                else alert("Error: Could not delete review.");
            }
        };

        if (Platform.OS === 'web') {
            // ✅ Fix para sa Browser
            if (window.confirm("Are you sure you want to remove this feedback?")) {
                await performDelete();
            }
        } else {
            // Para sa Mobile (Android/iOS)
            Alert.alert(
                "Delete Review",
                "Are you sure you want to remove this feedback?",
                [
                    { text: "Cancel", style: "cancel" },
                    { text: "Delete", style: "destructive", onPress: performDelete }
                ]
            );
        }
    };

    useEffect(() => { fetchReviews(); }, []);

    const renderStars = (rating: number) => (
        <View style={styles.starRow}>
            {[1, 2, 3, 4, 5].map((num) => (
                <Ionicons 
                    key={num} 
                    name={rating >= num ? "star" : "star-outline"} 
                    size={14} 
                    color={Palette.warmCopper} 
                />
            ))}
        </View>
    );

    const averageRating = reviews.length > 0
        ? reviews.reduce((sum, review) => sum + (Number(review.rating) || 0), 0) / reviews.length
        : 0;
    const filteredReviews = reviews.filter((review) => {
        const matchesRating = ratingFilter === null || Number(review.rating) === ratingFilter;
        const query = searchQuery.trim().toLowerCase();
        const matchesSearch = !query || [review.product_name, review.user_name, review.comment]
            .some((value) => String(value || '').toLowerCase().includes(query));
        return matchesRating && matchesSearch;
    });

    const renderReviewItem = ({ item }: any) => (
        <View style={styles.reviewCard}>
            <View style={styles.cardHeader}>
                <View style={styles.userInfo}>
                    <Text style={styles.userName}>{item.user_name}</Text>
                    <Text style={styles.dateText}>{new Date(item.createdAt).toLocaleDateString()}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                    {renderStars(item.rating)}
                    {/* ✅ TRASH BUTTON */}
                    <TouchableOpacity 
                        onPress={() => deleteReview(item.id)} 
                        style={styles.deleteBtn}
                        activeOpacity={0.6}
                    >
                        <Ionicons name="trash-outline" size={20} color="#ef4444" />
                    </TouchableOpacity>
                </View>
            </View>

            <View style={styles.productBadge}>
                <Text style={styles.productName}>🍈 {item.product_name}</Text>
            </View>

            <View style={styles.commentBox}>
                <Text style={styles.commentText}>"{item.comment}"</Text>
            </View>
            
            <View style={styles.footer}>
                <Text style={styles.reviewId}>REF: {item.id.slice(-8).toUpperCase()}</Text>
            </View>
        </View>
    );

    return (
        <View style={styles.screenContainer}>
            <AdminSidebar />
            <View style={styles.mainContent}>
                <View style={styles.headerSection}>
                    <View>
                        <Text style={styles.title}>Product Reviews</Text>
                        <Text style={styles.subtitle}>Detailed logs of customer feedback.</Text>
                    </View>
                    <View style={styles.summaryRow}>
                        <View style={styles.statsContainer}>
                            <Text style={styles.statsValue}>{reviews.length}</Text>
                            <Text style={styles.statsText}>Total Reviews</Text>
                        </View>
                        <View style={styles.ratingSummary}>
                            <Ionicons name="star" size={17} color={Palette.warmCopper} />
                            <Text style={styles.ratingValue}>{averageRating.toFixed(1)}</Text>
                            <Text style={styles.ratingLabel}>Overall Store Rating</Text>
                        </View>
                    </View>
                </View>

                <View style={styles.searchBar}>
                    <Ionicons name="search-outline" size={18} color={Palette.slate} />
                    <TextInput
                        value={searchQuery}
                        onChangeText={setSearchQuery}
                        placeholder="Search product, customer, or review"
                        placeholderTextColor={Palette.slate}
                        style={styles.searchInput}
                        autoCapitalize="none"
                        returnKeyType="search"
                    />
                    {!!searchQuery && (
                        <TouchableOpacity onPress={() => setSearchQuery('')} accessibilityLabel="Clear review search">
                            <Ionicons name="close-circle" size={18} color={Palette.slate} />
                        </TouchableOpacity>
                    )}
                </View>

                <View style={styles.filterRow}>
                    {[null, 5, 4, 3, 2, 1].map((rating) => {
                        const selected = ratingFilter === rating;
                        const label = rating === null ? 'All' : `${rating}★`;
                        return (
                            <TouchableOpacity
                                key={label}
                                onPress={() => setRatingFilter(rating)}
                                style={[styles.filterPill, selected && styles.filterPillSelected]}
                                accessibilityRole="button"
                                accessibilityState={{ selected }}
                            >
                                <Text style={[styles.filterText, selected && styles.filterTextSelected]}>{label}</Text>
                            </TouchableOpacity>
                        );
                    })}
                </View>

                {loading ? (
                    <View style={styles.center}>
                        <ActivityIndicator size="large" color={Palette.warmCopper} />
                    </View>
                ) : (
                    <FlatList
                        data={filteredReviews}
                        keyExtractor={(item) => item.id}
                        renderItem={renderReviewItem}
                        contentContainerStyle={[styles.listContainer, filteredReviews.length === 0 && styles.emptyListContainer]}
                        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => {setRefreshing(true); fetchReviews();}} />}
                        ListEmptyComponent={(
                            <View style={styles.emptyCard}>
                                <Ionicons name="chatbubble-ellipses-outline" size={36} color={Palette.mutedSage} />
                                <Text style={styles.emptyTitle}>No product reviews found yet.</Text>
                                <Text style={styles.emptyDescription}>
                                    {reviews.length === 0 ? 'Customer feedback will appear here.' : 'Try another rating or search term.'}
                                </Text>
                            </View>
                        )}
                    />
                )}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    screenContainer: { flex: 1, flexDirection: 'row', backgroundColor: Palette.linenWhite },
    mainContent: { flex: 1, padding: 30 },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    headerSection: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, gap: 16, flexWrap: 'wrap' },
    title: { fontSize: 32, fontFamily: Fonts.bold, color: Palette.charcoalEspresso },
    subtitle: { fontSize: 14, color: Palette.slate, marginTop: 4 },
    summaryRow: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
    statsContainer: { flexDirection: 'row', alignItems: 'baseline', gap: 8, backgroundColor: '#fff', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: '#eee4d8' },
    statsValue: { color: Palette.charcoalEspresso, fontFamily: Fonts.bold, fontSize: 18 },
    statsText: { color: Palette.slate, fontFamily: Fonts.medium, fontSize: 12 },
    ratingSummary: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#fff', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: '#eee4d8' },
    ratingValue: { color: Palette.charcoalEspresso, fontFamily: Fonts.bold, fontSize: 18 },
    ratingLabel: { color: Palette.slate, fontFamily: Fonts.medium, fontSize: 12 },
    searchBar: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#fff', borderWidth: 1, borderColor: '#e8e1d8', borderRadius: 9, paddingHorizontal: 12, marginBottom: 12 },
    searchInput: { flex: 1, minWidth: 0, paddingVertical: 10, fontFamily: Fonts.medium, fontSize: 14, color: Palette.deepObsidian, outlineStyle: 'none' as any },
    filterRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, paddingBottom: 14 },
    filterPill: { alignSelf: 'flex-start', borderWidth: 1, borderColor: '#e8e1d8', backgroundColor: '#fff', borderRadius: 18, paddingHorizontal: 16, paddingVertical: 8 },
    filterPillSelected: { backgroundColor: Palette.warmCopper, borderColor: Palette.warmCopper },
    filterText: { fontSize: 12, fontFamily: Fonts.semiBold, color: Palette.body },
    filterTextSelected: { color: '#fff' },
    listContainer: { paddingBottom: 40 },
    emptyListContainer: { flexGrow: 1 },
    reviewCard: { 
        backgroundColor: '#FFFFFF', borderRadius: 16, padding: 24, marginBottom: 20, borderWidth: 1, borderColor: '#EDF2F7',
        ...Platform.select({ web: { boxShadow: '0px 4px 12px rgba(0, 0, 0, 0.03)' }, android: { elevation: 2 } })
    },
    cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 15 },
    userInfo: { flex: 1 },
    userName: { color: Palette.charcoalEspresso, fontSize: 16, fontFamily: Fonts.bold },
    dateText: { color: Palette.slate, fontSize: 11, marginTop: 2 },
    starRow: { flexDirection: 'row', gap: 2 },
    deleteBtn: { marginTop: 12, padding: 8, backgroundColor: '#fff1f1', borderRadius: 8 },
    productBadge: { alignSelf: 'flex-start', backgroundColor: '#FFF9F5', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6, borderWidth: 1, borderColor: '#FFE8D6', marginBottom: 12 },
    productName: { color: Palette.warmCopper, fontSize: 12, fontFamily: Fonts.bold, textTransform: 'uppercase' },
    commentBox: { backgroundColor: '#F9FAFB', padding: 15, borderRadius: 10 },
    commentText: { color: '#4A5568', fontSize: 15, lineHeight: 22, fontFamily: Fonts.medium, fontStyle: 'italic' },
    footer: { marginTop: 15, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#F7FAFC' },
    reviewId: { color: Palette.slate, fontSize: 10, letterSpacing: 1, opacity: 0.5 },
    emptyCard: { flex: 1, minHeight: 220, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#eee4d8', padding: 30 },
    emptyTitle: { marginTop: 12, color: Palette.charcoalEspresso, fontFamily: Fonts.bold, fontSize: 15, textAlign: 'center' },
    emptyDescription: { marginTop: 5, color: Palette.slate, fontFamily: Fonts.medium, fontSize: 12, textAlign: 'center' }
});