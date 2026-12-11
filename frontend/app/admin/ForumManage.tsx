import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, ActivityIndicator, Alert, Platform, TextInput, Image, Modal } from 'react-native';
import AdminSidebar from '@/components/admin/AdminSidebar';
import { Fonts, Palette } from '@/constants/theme';
import { API_URL, apiFetch } from '@/config/appconf';
import { Ionicons } from '@expo/vector-icons';

export default function ForumManage() {
    const [posts, setPosts] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedPost, setSelectedPost] = useState<any | null>(null);
    const [comments, setComments] = useState<any[]>([]);
    const [commentsLoading, setCommentsLoading] = useState(false);
    const [deletingCommentId, setDeletingCommentId] = useState<string | null>(null);

    const fetchPosts = async () => {
        setLoading(true);
        try {
            // ✅ Dito kukuha ng posts, siguraduhin na may route ka na ganito sa backend
            const res = await apiFetch(`${API_URL}/admin/forum/posts`, {
                headers: { 'ngrok-skip-browser-warning': 'true', 'Accept': 'application/json' }
            });
            const json = await res.json();
            if (json.success) {
                setPosts(json.posts);
            }
        } catch (err) {
            console.error("Forum Fetch Error:", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchPosts(); }, []);

    useEffect(() => {
        if (!selectedPost) {
            setComments([]);
            return;
        }

        let cancelled = false;
        const postId = selectedPost._id || selectedPost.id;
        setCommentsLoading(true);
        apiFetch(`${API_URL}/forum/posts/${postId}/comments`, {
            headers: { 'ngrok-skip-browser-warning': 'true', 'Accept': 'application/json' }
        })
            .then((res) => res.json())
            .then((json) => {
                if (!cancelled && json.success) setComments(Array.isArray(json.comments) ? json.comments : []);
            })
            .catch((err) => {
                console.error('Forum Comments Error:', err);
                if (!cancelled) setComments([]);
            })
            .finally(() => {
                if (!cancelled) setCommentsLoading(false);
            });

        return () => { cancelled = true; };
    }, [selectedPost]);

    const filteredPosts = posts.filter((post) => {
        const query = searchQuery.trim().toLowerCase();
        if (!query) return true;
        return `${post.username || post.author || ''} ${post.content || post.text || ''} ${post.title || ''}`
            .toLowerCase()
            .includes(query);
    });

    const confirmDestructiveAction = (title: string, message: string, action: () => void) => {
        if (Platform.OS === 'web') {
            if (window.confirm(`${title}\n\n${message}`)) action();
            return;
        }

        Alert.alert(title, message, [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Delete', style: 'destructive', onPress: action },
        ]);
    };

    const handleDelete = (postId: string) => {
        const deleteAction = async () => {
            try {
                const res = await apiFetch(`${API_URL}/admin/forum/post/${postId}`, {
                    method: 'DELETE',
                    headers: { 'ngrok-skip-browser-warning': 'true' }
                });
                const json = await res.json();
                if (json.success) {
                    if (Platform.OS === 'web') alert("Post Deleted!");
                    if (String(selectedPost?._id || selectedPost?.id) === String(postId)) setSelectedPost(null);
                    fetchPosts(); // Refresh listahan
                }
            } catch (err) {
                alert("Failed to delete post.");
            }
        };

        confirmDestructiveAction('Delete post?', 'This post will be permanently removed.', deleteAction);
    };

    const handleDeleteComment = (commentId: string) => {
        const deleteAction = async () => {
            setDeletingCommentId(commentId);
            try {
                const res = await apiFetch(`${API_URL}/admin/forum/post/${commentId}`, {
                    method: 'DELETE',
                    headers: { 'ngrok-skip-browser-warning': 'true' }
                });
                const json = await res.json();
                if (!res.ok || !json.success) throw new Error(json.error || 'Failed to delete comment');
                setComments((current) => current.filter((comment) => String(comment._id || comment.id) !== String(commentId)));
            } catch (err) {
                console.error('Comment Delete Error:', err);
                if (Platform.OS === 'web') alert('Failed to delete comment.');
                else Alert.alert('Error', 'Failed to delete comment.');
            } finally {
                setDeletingCommentId(null);
            }
        };

        confirmDestructiveAction('Delete comment?', 'This comment will be permanently removed.', deleteAction);
    };

    return (
        <View style={{ flex: 1, flexDirection: 'row', backgroundColor: Palette.linenWhite }}>
            <AdminSidebar />
            
            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 40 }}>
                <View style={styles.header}>
                    <View>
                        <Text style={styles.title}>Forum Management</Text>
                        <Text style={styles.subtitle}>Moderate community discussions and remove inappropriate content.</Text>
                    </View>
                    <View style={styles.headerActions}>
                        <View style={styles.countBadge}>
                            <Text style={styles.countValue}>{posts.length}</Text>
                            <Text style={styles.countLabel}>POSTS</Text>
                        </View>
                        <TouchableOpacity style={styles.refreshBtn} onPress={fetchPosts} accessibilityLabel="Refresh forum posts">
                            <Ionicons name="refresh" size={20} color={Palette.white} />
                        </TouchableOpacity>
                    </View>
                </View>

                <View style={styles.searchBar}>
                    <Ionicons name="search-outline" size={18} color={Palette.slate} />
                    <TextInput
                        value={searchQuery}
                        onChangeText={setSearchQuery}
                        placeholder="Search author or post content"
                        placeholderTextColor={Palette.slate}
                        style={styles.searchInput}
                        autoCapitalize="none"
                        returnKeyType="search"
                    />
                    {!!searchQuery && (
                        <TouchableOpacity onPress={() => setSearchQuery('')} accessibilityLabel="Clear post search">
                            <Ionicons name="close-circle" size={18} color={Palette.slate} />
                        </TouchableOpacity>
                    )}
                </View>

                {loading ? (
                    <View style={styles.loadingArea}>
                        <ActivityIndicator size="large" color={Palette.warmCopper} />
                        <Text style={{ fontFamily: Fonts.medium, marginTop: 10 }}>Loading forum posts...</Text>
                    </View>
                ) : (
                    <View style={styles.tableCard}>
                        {/* Table Header */}
                        <View style={styles.tableHeader}>
                            <Text style={[styles.headText, { flex: 2 }]}>AUTHOR</Text>
                            <Text style={[styles.headText, { flex: 4 }]}>CONTENT SNIPPET</Text>
                            <Text style={[styles.headText, { flex: 1, textAlign: 'right' }]}>ACTION</Text>
                        </View>

                        {filteredPosts.length > 0 ? (
                            filteredPosts.map((item) => (
                                <View key={item._id || item.id} style={styles.tableRow}>
                                    <View style={{ flex: 2 }}>
                                        <Text style={styles.authorName}>{item.username || item.author || 'Unknown'}</Text>
                                        <Text style={styles.dateText}>{new Date(item.createdAt).toLocaleDateString()}</Text>
                                    </View>
                                    <Text style={[styles.cellText, { flex: 4 }]} numberOfLines={2}>
                                        {item.content || item.text}
                                    </Text>
                                    <View style={{ flex: 1, alignItems: 'flex-end' }}>
                                        <TouchableOpacity
                                            style={styles.viewBtn}
                                            onPress={() => setSelectedPost(item)}
                                            accessibilityLabel="View post details and comments"
                                        >
                                            <Ionicons name="eye-outline" size={18} color={Palette.deepObsidian} />
                                        </TouchableOpacity>
                                        <TouchableOpacity 
                                            style={styles.deleteBtn}
                                            onPress={() => handleDelete(item._id || item.id)}
                                        >
                                            <Ionicons name="trash" size={18} color="#ef4444" />
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            ))
                        ) : (
                            <View style={styles.emptyState}>
                                <Ionicons name="chatbubbles-outline" size={36} color={Palette.mutedSage} />
                                <Text style={styles.emptyTitle}>No forum posts found.</Text>
                                <Text style={styles.emptyDescription}>
                                    {posts.length === 0 ? 'Community posts will appear here.' : 'Try a different author or keyword.'}
                                </Text>
                            </View>
                        )}
                    </View>
                )}
            </ScrollView>

            <Modal visible={!!selectedPost} transparent animationType="fade" onRequestClose={() => setSelectedPost(null)}>
                <View style={styles.modalOverlay}>
                    <View style={styles.modalCard}>
                        <View style={styles.modalHeader}>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.modalTitle}>Post Details</Text>
                                <Text style={styles.modalMeta}>
                                    {selectedPost?.username || selectedPost?.author || 'Unknown author'}
                                    {selectedPost?.createdAt ? ` · ${new Date(selectedPost.createdAt).toLocaleString()}` : ''}
                                </Text>
                            </View>
                            <TouchableOpacity onPress={() => setSelectedPost(null)} style={styles.closeBtn} accessibilityLabel="Close post details">
                                <Ionicons name="close" size={21} color={Palette.slate} />
                            </TouchableOpacity>
                        </View>

                        {selectedPost && (
                            <ScrollView showsVerticalScrollIndicator={false}>
                                {!!selectedPost.title && <Text style={styles.postTitle}>{selectedPost.title}</Text>}
                                <Text style={styles.fullContent}>{selectedPost.content || selectedPost.text || ''}</Text>
                                {(selectedPost.image_url || selectedPost.imageUrl || selectedPost.image || selectedPost.photo) && (
                                    <Image
                                        source={{ uri: selectedPost.image_url || selectedPost.imageUrl || selectedPost.image || selectedPost.photo }}
                                        style={styles.postImage}
                                        resizeMode="cover"
                                    />
                                )}

                                <View style={styles.commentsHeader}>
                                    <Text style={styles.commentsTitle}>Comments</Text>
                                    {!commentsLoading && <Text style={styles.commentCount}>{comments.length}</Text>}
                                </View>

                                {commentsLoading ? (
                                    <ActivityIndicator color={Palette.warmCopper} style={{ marginVertical: 20 }} />
                                ) : comments.length === 0 ? (
                                    <Text style={styles.noComments}>No comments on this post.</Text>
                                ) : (
                                    comments.map((comment, index) => {
                                        const commentId = String(comment._id || comment.id || index);
                                        return (
                                            <View key={commentId} style={styles.commentRow}>
                                                <View style={{ flex: 1 }}>
                                                    <Text style={styles.commentAuthor}>{comment.username || comment.user_name || comment.author || 'Anonymous'}</Text>
                                                    <Text style={styles.commentContent}>{comment.content || comment.text || ''}</Text>
                                                    {!!comment.created_at && <Text style={styles.commentDate}>{new Date(comment.created_at).toLocaleString()}</Text>}
                                                </View>
                                                <TouchableOpacity
                                                    style={styles.commentDeleteBtn}
                                                    onPress={() => handleDeleteComment(commentId)}
                                                    disabled={deletingCommentId === commentId}
                                                    accessibilityLabel="Delete comment"
                                                >
                                                    {deletingCommentId === commentId
                                                        ? <ActivityIndicator size="small" color="#b91c1c" />
                                                        : <Ionicons name="trash-outline" size={17} color="#b91c1c" />}
                                                </TouchableOpacity>
                                            </View>
                                        );
                                    })
                                )}
                            </ScrollView>
                        )}
                    </View>
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20, gap: 12 },
    headerActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    countBadge: { flexDirection: 'row', alignItems: 'baseline', gap: 6, backgroundColor: '#fff', borderWidth: 1, borderColor: '#eee4d8', borderRadius: 9, paddingHorizontal: 12, paddingVertical: 9 },
    countValue: { fontSize: 17, fontFamily: Fonts.bold, color: Palette.charcoalEspresso },
    countLabel: { fontSize: 10, fontFamily: Fonts.bold, color: Palette.slate },
    title: { fontSize: 28, fontFamily: Fonts.bold, color: Palette.charcoalEspresso },
    subtitle: { fontSize: 14, color: Palette.slate, fontFamily: Fonts.medium, marginTop: 4 },
    refreshBtn: { backgroundColor: Palette.warmCopper, padding: 12, borderRadius: 10 },
    searchBar: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#fff', borderWidth: 1, borderColor: '#e8e1d8', borderRadius: 9, paddingHorizontal: 12, marginBottom: 16 },
    searchInput: { flex: 1, minWidth: 0, paddingVertical: 10, fontFamily: Fonts.medium, fontSize: 14, color: Palette.deepObsidian, outlineStyle: 'none' as any },
    loadingArea: { marginTop: 100, alignItems: 'center' },
    tableCard: { backgroundColor: '#fff', borderRadius: 15, elevation: 3, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 10, overflow: 'hidden' },
    tableHeader: { flexDirection: 'row', backgroundColor: Palette.sand, padding: 20 },
    headText: { color: Palette.charcoal, fontFamily: Fonts.bold, fontSize: 12, letterSpacing: 1 },
    tableRow: { flexDirection: 'row', padding: 20, borderBottomWidth: 1, borderBottomColor: '#f1f5f9', alignItems: 'center' },
    authorName: { fontSize: 14, fontFamily: Fonts.bold, color: Palette.charcoalEspresso },
    dateText: { fontSize: 11, color: Palette.slate, fontFamily: Fonts.medium },
    cellText: { fontSize: 14, color: Palette.deepObsidian, fontFamily: Fonts.medium, paddingRight: 10 },
    deleteBtn: { backgroundColor: '#fee2e2', padding: 10, borderRadius: 8 },
    viewBtn: { backgroundColor: '#f3eee7', padding: 10, borderRadius: 8, marginBottom: 6 },
    emptyState: { padding: 44, alignItems: 'center', justifyContent: 'center' },
    emptyTitle: { marginTop: 10, fontFamily: Fonts.bold, color: Palette.charcoalEspresso, fontSize: 15, textAlign: 'center' },
    emptyDescription: { marginTop: 5, fontFamily: Fonts.medium, color: Palette.slate, fontSize: 12, textAlign: 'center' },
    modalOverlay: { flex: 1, backgroundColor: 'rgba(28,25,23,0.55)', justifyContent: 'center', alignItems: 'center', padding: 18 },
    modalCard: { width: '100%', maxWidth: 680, maxHeight: '90%', backgroundColor: Palette.linenWhite, borderRadius: 14, padding: 22 },
    modalHeader: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 14 },
    modalTitle: { fontSize: 20, fontFamily: Fonts.bold, color: Palette.charcoalEspresso },
    modalMeta: { marginTop: 4, fontSize: 12, fontFamily: Fonts.medium, color: Palette.slate },
    closeBtn: { backgroundColor: '#f3eee7', padding: 7, borderRadius: 18, marginLeft: 12 },
    postTitle: { fontSize: 16, fontFamily: Fonts.bold, color: Palette.deepObsidian, marginBottom: 8 },
    fullContent: { fontSize: 14, fontFamily: Fonts.regular, color: Palette.deepObsidian, lineHeight: 21, marginBottom: 14 },
    postImage: { width: '100%', height: 260, borderRadius: 10, marginBottom: 16, backgroundColor: '#f3eee7' },
    commentsHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 14, borderTopWidth: 1, borderTopColor: '#e8e1d8', marginBottom: 8 },
    commentsTitle: { fontSize: 14, fontFamily: Fonts.bold, color: Palette.charcoalEspresso },
    commentCount: { fontSize: 11, fontFamily: Fonts.bold, color: Palette.warmCopper, backgroundColor: '#fff3e8', paddingHorizontal: 7, paddingVertical: 3, borderRadius: 10 },
    noComments: { paddingVertical: 14, fontSize: 12, fontFamily: Fonts.medium, color: Palette.slate },
    commentRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#eee8e0' },
    commentAuthor: { fontSize: 12, fontFamily: Fonts.bold, color: Palette.charcoalEspresso, marginBottom: 4 },
    commentContent: { fontSize: 13, fontFamily: Fonts.regular, color: Palette.deepObsidian, lineHeight: 19 },
    commentDate: { fontSize: 10, fontFamily: Fonts.medium, color: Palette.slate, marginTop: 5 },
    commentDeleteBtn: { minWidth: 34, minHeight: 34, borderRadius: 7, backgroundColor: '#fee2e2', alignItems: 'center', justifyContent: 'center' },
});