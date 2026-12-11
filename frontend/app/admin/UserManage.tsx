import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    ActivityIndicator,
    TouchableOpacity,
    Alert,
    ScrollView,
    Modal,
    TextInput,
    Platform,
    StyleSheet as RNStyleSheet,
} from 'react-native';
import { useUser } from '@/contexts/UserContext';
import { useResponsive } from '@/utils/platform';
import { Picker } from '@react-native-picker/picker';
import { API_URL, apiFetch } from '@/config/appconf';
import { useAdminStyles } from '@/styles/admin_styles/index.styles';
import AdminSidebar from '@/components/admin/AdminSidebar';
import { Fonts, Palette } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';

// ✅ Pre-defined Reasons for Deactivation Email
const DEACTIVATION_REASONS = [
    "Violation of Terms of Service",
    "Spamming or Suspicious Activity",
    "Inappropriate Content/Harassment",
    "Account Requested for Deletion",
    "Security Breach/Compromised Account",
    "Policy Violation - Multi-accounting",
    "Administrative Maintenance"
];

// Interface for User Data
interface User {
    _id: string;
    id: string;
    name: string;
    email: string;
    role: string;
    isActive?: boolean;
    is_active?: boolean;
    isDeactivated?: boolean;
    is_deactivated?: boolean;
    deactivated?: boolean;
    status?: string;
}

const isDeactivatedUser = (user: User) => {
    const status = String(user.status || '').trim().toLowerCase();
    return user.isActive === false ||
        user.is_active === false ||
        user.isDeactivated === true ||
        user.is_deactivated === true ||
        user.deactivated === true ||
        ['deactivated', 'inactive', 'disabled'].includes(status);
};

export default function UserManage() {
    const styles = useAdminStyles();
    const { isWeb, isSmallScreen } = useResponsive();
    const { user: currentUser, loading: authLoading } = useUser();

    // State Management
    const [sidebarVisible, setSidebarVisible] = useState(false);
    const [users, setUsers] = useState<User[]>([]);
    const [loading, setLoading] = useState(true);
    const [showDeactivated, setShowDeactivated] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [roleFilter, setRoleFilter] = useState<'All' | 'Users' | 'Admins'>('All');
    const [deactivateModalVisible, setDeactivateModalVisible] = useState(false);
    
    // Default to the first reason in the list
    const [deactivateReason, setDeactivateReason] = useState(DEACTIVATION_REASONS[0]);
    
    const [userToDeactivate, setUserToDeactivate] = useState<User | null>(null);
    const [deactivating, setDeactivating] = useState(false);

    // Fetch users from backend
    const fetchUsers = () => {
        setLoading(true);
        apiFetch(`${API_URL}/admin/users`, {
            headers: {
                'ngrok-skip-browser-warning': 'true',
                'Accept': 'application/json',
            }
        })
            .then((res) => {
                if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
                return res.json();
            })
            .then((data) => {
                const normalizedUsers = data.users.map((user: any) => ({
                    ...user,
                    _id: user._id || user.id,
                }));
                setUsers(normalizedUsers);
            })
            .catch((err) => {
                console.error('Fetch Users Error:', err);
                Alert.alert('Error', 'Failed to fetch users list.');
            })
            .finally(() => setLoading(false));
    };

    // Update user role
    const updateUserRole = (userId: string, newRole: string) => {
        apiFetch(`${API_URL}/admin/users/${userId}/role`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'ngrok-skip-browser-warning': 'true',
            },
            body: JSON.stringify({ role: newRole }),
        })
            .then((res) => res.json())
            .then((data) => {
                if (data.success) {
                    Alert.alert('Success', `User is now an ${newRole}.`);
                    fetchUsers();
                } else {
                    Alert.alert('Error', data.error || 'Failed to update role.');
                }
            })
            .catch((err) => {
                console.error('Update Role Error:', err);
                Alert.alert('Error', 'Failed to update role.');
            });
    };

    const requestConfirmation = (title: string, message: string, onConfirm: () => void) => {
        if (Platform.OS === 'web') {
            if (window.confirm(`${title}\n\n${message}`)) onConfirm();
            return;
        }

        Alert.alert(title, message, [
            { text: 'Keep Current', style: 'cancel' },
            { text: 'Confirm', style: 'destructive', onPress: onConfirm },
        ]);
    };

    const confirmRoleChange = (managedUser: User, newRole: string) => {
        if (newRole === managedUser.role) return;
        requestConfirmation(
            'Change user role?',
            `Change ${managedUser.name || managedUser.email} to ${newRole === 'admin' ? 'Admin' : 'User'}?`,
            () => updateUserRole(managedUser._id, newRole)
        );
    };

    // Deactivate Logic
    const openDeactivateModal = (user: User) => {
        setUserToDeactivate(user);
        setDeactivateReason(DEACTIVATION_REASONS[0]); 
        setDeactivateModalVisible(true);
    };

    const closeDeactivateModal = () => {
        setDeactivateModalVisible(false);
        setUserToDeactivate(null);
        setDeactivateReason(DEACTIVATION_REASONS[0]);
    };

    const confirmDeactivateUser = () => {
        if (!userToDeactivate) return;
        
        setDeactivating(true);
        // ✅ Ipapadala ang 'reason' sa backend para maisama sa email
        apiFetch(`${API_URL}/admin/users/${userToDeactivate._id}/deactivate`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'ngrok-skip-browser-warning': 'true',
            },
            body: JSON.stringify({ reason: deactivateReason }),
        })
            .then((res) => res.json())
            .then((data) => {
                if (data.success) {
                    // Magpapakita ng alert kung naging success ang email sending base sa backend response
                    const statusMsg = data.emailSent 
                        ? 'User deactivated and notification email sent successfully.' 
                        : 'User deactivated, but there was an issue sending the notification email.';
                    Alert.alert('Account Status Updated', statusMsg);
                    closeDeactivateModal();
                    fetchUsers();
                } else {
                    Alert.alert('Error', data.error || 'Failed to deactivate user.');
                }
            })
            .catch((err) => {
                console.error('Deactivate User Error:', err);
                Alert.alert('Error', 'Failed to connect to the server.');
            })
            .finally(() => setDeactivating(false));
    };

    // Reactivate user
    const reactivateUser = (userId: string) => {
        apiFetch(`${API_URL}/admin/users/${userId}/activate`, {
            method: 'PUT',
            headers: {
                'ngrok-skip-browser-warning': 'true',
            },
        })
            .then((res) => res.json())
            .then((data) => {
                if (data.success) {
                    const statusMsg = data.emailSent 
                        ? 'User reactivated and notified via email.' 
                        : 'User reactivated, but notification email failed.';
                    Alert.alert('Account Status Updated', statusMsg);
                    fetchUsers();
                } else {
                    Alert.alert('Error', data.error || 'Failed to reactivate user.');
                }
            })
            .catch((err) => {
                console.error('Reactivate User Error:', err);
                Alert.alert('Error', 'Failed to connect to the server.');
            });
    };

    const confirmReactivate = (managedUser: User) => {
        requestConfirmation(
            'Reactivate user?',
            `Restore access for ${managedUser.name || managedUser.email}?`,
            () => reactivateUser(managedUser._id)
        );
    };

    const isCurrentAdminRow = (managedUser: User) => {
        const currentEmail = currentUser?.email?.trim().toLowerCase();
        const managedEmail = managedUser.email?.trim().toLowerCase();
        const currentId = currentUser?.id ? String(currentUser.id) : '';
        const managedIds = [managedUser._id, managedUser.id].filter(Boolean).map(String);
        return Boolean(
            (currentEmail && managedEmail && currentEmail === managedEmail) ||
            (currentId && managedIds.includes(currentId))
        );
    };

    useEffect(() => {
        fetchUsers();
    }, []);

    const activeUsers = users.filter((managedUser) => !isDeactivatedUser(managedUser));
    const deactivatedUsers = users.filter(isDeactivatedUser);
    const adminCount = users.filter((managedUser) => String(managedUser.role).toLowerCase() === 'admin').length;
    const visibleUsers = users.filter((managedUser) => {
        if (showDeactivated !== isDeactivatedUser(managedUser)) return false;
        if (roleFilter === 'Admins' && String(managedUser.role).toLowerCase() !== 'admin') return false;
        if (roleFilter === 'Users' && String(managedUser.role).toLowerCase() === 'admin') return false;
        const searchText = searchQuery.trim().toLowerCase();
        return !searchText ||
            String(managedUser.name || '').toLowerCase().includes(searchText) ||
            String(managedUser.email || '').toLowerCase().includes(searchText);
    });

    if (loading && users.length === 0) {
        return (
            <View style={styles.centeredContainer}>
                <ActivityIndicator size="large" color={Palette.warmCopper} />
                <Text style={{ marginTop: 12, fontFamily: Fonts.medium, color: Palette.slate }}>Loading users...</Text>
            </View>
        );
    }

    return (
        <View style={{ flex: 1, flexDirection: (isSmallScreen || !isWeb) ? 'column' : 'row', backgroundColor: Palette.linenWhite }}>
            <AdminSidebar isVisible={sidebarVisible} onClose={() => setSidebarVisible(false)} />

            {sidebarVisible && (isSmallScreen || !isWeb) && (
                <TouchableOpacity
                    style={overlayStyles.overlay}
                    activeOpacity={1}
                    onPress={() => setSidebarVisible(false)}
                />
            )}

            <View style={{ flex: 1 }}>
                <ScrollView
                    style={[styles.container]}
                    contentContainerStyle={(isSmallScreen || !isWeb) ? undefined : { paddingBottom: 40 }}
                    showsVerticalScrollIndicator={false}
                >
                    {/* Mobile Header */}
                    {(isSmallScreen || !isWeb) && (
                        <View style={mobileHeaderStyles.header}>
                            <TouchableOpacity onPress={() => setSidebarVisible(true)}>
                                <Ionicons name="menu" size={32} color={Palette.deepObsidian} />
                            </TouchableOpacity>
                            <Text style={mobileHeaderStyles.title}>User Management</Text>
                            <View style={{ width: 32 }} />
                        </View>
                    )}

                    {/* Standard Header */}
                    <View style={styles.header}>
                        <Text style={styles.title}>Manage Users</Text>
                    </View>

                    <View style={localStyles.summaryRow}>
                        <View style={localStyles.summaryBadge}>
                            <Text style={localStyles.summaryCount}>{activeUsers.length}</Text>
                            <Text style={localStyles.summaryLabel}>Active Users</Text>
                        </View>
                        <View style={localStyles.summaryBadge}>
                            <Text style={localStyles.summaryCount}>{adminCount}</Text>
                            <Text style={localStyles.summaryLabel}>Admins</Text>
                        </View>
                    </View>

                    <View style={[styles.card, { marginBottom: 40 }]}>
                        <View style={localStyles.directoryHeader}>
                            <Text style={styles.cardTitle}>User Directory</Text>
                        </View>

                        <View style={localStyles.searchField}>
                            <Ionicons name="search-outline" size={18} color={Palette.slate} />
                            <TextInput
                                value={searchQuery}
                                onChangeText={setSearchQuery}
                                placeholder="Search username or email"
                                placeholderTextColor={Palette.slate}
                                style={localStyles.searchInput}
                                autoCapitalize="none"
                                returnKeyType="search"
                            />
                            {!!searchQuery && (
                                <TouchableOpacity onPress={() => setSearchQuery('')} accessibilityLabel="Clear user search">
                                    <Ionicons name="close-circle" size={18} color={Palette.slate} />
                                </TouchableOpacity>
                            )}
                        </View>

                        <View style={localStyles.filterToolbar}>
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={localStyles.filterPills}>
                                {(['All', 'Users', 'Admins'] as const).map((filter) => {
                                    const selected = roleFilter === filter;
                                    return (
                                        <TouchableOpacity
                                            key={filter}
                                            onPress={() => setRoleFilter(filter)}
                                            style={[localStyles.filterPill, selected && localStyles.filterPillSelected]}
                                            accessibilityRole="button"
                                            accessibilityState={{ selected }}
                                        >
                                            <Text style={[localStyles.filterText, selected && localStyles.filterTextSelected]}>{filter}</Text>
                                        </TouchableOpacity>
                                    );
                                })}
                            </ScrollView>
                            <TouchableOpacity
                                style={[localStyles.deactivatedToggle, showDeactivated && localStyles.deactivatedToggleActive]}
                                onPress={() => setShowDeactivated((previous) => !previous)}
                                accessibilityRole="switch"
                                accessibilityState={{ checked: showDeactivated }}
                            >
                                <Ionicons name={showDeactivated ? 'eye-outline' : 'eye-off-outline'} size={16} color={showDeactivated ? Palette.warmCopper : Palette.slate} />
                                <Text style={[localStyles.deactivatedText, showDeactivated && { color: Palette.warmCopper }]}>
                                    {showDeactivated ? 'Showing Deactivated' : 'Show Deactivated'}
                                </Text>
                            </TouchableOpacity>
                        </View>

                        {visibleUsers.length === 0 ? (
                            <View style={localStyles.emptyDirectory}>
                                <Ionicons name="people-outline" size={34} color={Palette.mutedSage} />
                                <Text style={localStyles.emptyTitle}>
                                    {showDeactivated && deactivatedUsers.length === 0
                                        ? 'No deactivated users found.'
                                        : 'No users match these filters.'}
                                </Text>
                                <Text style={localStyles.emptyDescription}>Try another search or role filter.</Text>
                            </View>
                        ) : (
                            visibleUsers.map((managedUser) => {
                                const isSelf = isCurrentAdminRow(managedUser);
                                const isActive = !isDeactivatedUser(managedUser);
                                return <View key={managedUser._id} style={styles.userRow}>
                                    <View style={styles.userInfo}>
                                        <View style={localStyles.nameRow}>
                                            <Text style={styles.userName}>{managedUser.name}</Text>
                                            {isSelf && <Text style={localStyles.youBadge}>YOU</Text>}
                                        </View>
                                        <Text style={styles.userEmail}>{managedUser.email}</Text>
                                        <View style={{flexDirection: 'row', marginTop: 4}}>
                                            <View style={{
                                                backgroundColor: isActive ? '#dcfce7' : '#fee2e2',
                                                paddingHorizontal: 8,
                                                paddingVertical: 2,
                                                borderRadius: 4
                                            }}>
                                                <Text style={{fontSize: 10, color: isActive ? '#166534' : '#991b1b', fontFamily: Fonts.bold}}>
                                                    {isActive ? 'ACTIVE' : 'DEACTIVATED'}
                                                </Text>
                                            </View>
                                        </View>
                                    </View>
                                    <View style={styles.userActions}>
                                        <View style={[styles.pickerWrapper, isSelf && localStyles.disabledControl]}>
                                            <Picker
                                                selectedValue={managedUser.role}
                                                enabled={!isSelf}
                                                onValueChange={(itemValue) => {
                                                    if (isSelf) return;
                                                    if (itemValue === 'deactivate') {
                                                        openDeactivateModal(managedUser);
                                                    } else {
                                                        confirmRoleChange(managedUser, itemValue);
                                                    }
                                                }}
                                                style={[styles.picker, isSelf && localStyles.disabledControl]}
                                                mode="dropdown"
                                            >
                                                <Picker.Item label="User" value="user" />
                                                <Picker.Item label="Admin" value="admin" />
                                                <Picker.Item label="Deactivate" value="deactivate" color="red" />
                                            </Picker>
                                        </View>
                                        {managedUser.isActive === false ? (
                                            <TouchableOpacity
                                                onPress={() => confirmReactivate(managedUser)}
                                                style={[styles.retryBtn, isSelf && localStyles.disabledControl]}
                                                disabled={isSelf}
                                            >
                                                <Text style={styles.retryBtnText}>Reactivate</Text>
                                            </TouchableOpacity>
                                        ) : (
                                            <TouchableOpacity
                                                onPress={() => openDeactivateModal(managedUser)}
                                                style={[styles.deleteBtn, isSelf && localStyles.disabledControl]}
                                                disabled={isSelf}
                                            >
                                                <Text style={styles.deleteBtnText}>Deactivate</Text>
                                            </TouchableOpacity>
                                        )}
                                    </View>
                                </View>;
                            })
                        )}
                    </View>
                </ScrollView>

                {/* ✅ Deactivation Modal with Automatic Email Reason Picker */}
                <Modal
                    visible={deactivateModalVisible}
                    transparent={true}
                    animationType="fade"
                    onRequestClose={closeDeactivateModal}
                >
                    <View style={modalStyles.overlay}>
                        <View style={modalStyles.modalContainer}>
                            <Text style={modalStyles.modalTitle}>Deactivate Account</Text>
                            {userToDeactivate && (
                                <Text style={modalStyles.userInfo}>
                                    Target: {userToDeactivate.name} ({userToDeactivate.email})
                                </Text>
                            )}
                            
                            <Text style={modalStyles.label}>Select deactivation reason:</Text>
                            
                            <View style={localPickerStyles.pickerContainer}>
                                <Picker
                                    selectedValue={deactivateReason}
                                    onValueChange={(itemValue) => setDeactivateReason(itemValue)}
                                    style={localPickerStyles.picker}
                                >
                                    {DEACTIVATION_REASONS.map((reason, index) => (
                                        <Picker.Item key={index} label={reason} value={reason} />
                                    ))}
                                </Picker>
                            </View>

                            <View style={{backgroundColor: '#fffbeb', padding: 12, borderRadius: 8, marginBottom: 20}}>
                                <Text style={{fontSize: 11, color: '#92400e', fontFamily: Fonts.medium}}>
                                    📧 An automated notice will be sent via Mailtrap to the user's registered email address.
                                </Text>
                            </View>

                            <View style={modalStyles.buttonRow}>
                                <TouchableOpacity style={modalStyles.cancelBtn} onPress={closeDeactivateModal}>
                                    <Text style={modalStyles.cancelBtnText}>Cancel</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={[modalStyles.confirmBtn, deactivating && modalStyles.disabledBtn]}
                                    onPress={confirmDeactivateUser}
                                    disabled={deactivating}
                                >
                                    <Text style={modalStyles.confirmBtnText}>
                                        {deactivating ? 'Notifying...' : 'Confirm'}
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    </View>
                </Modal>
            </View>
        </View>
    );
}

// Local Styles
const localPickerStyles = RNStyleSheet.create({
    pickerContainer: {
        borderWidth: 1,
        borderColor: '#ddd',
        borderRadius: 12,
        backgroundColor: '#f9f9f9',
        marginBottom: 15,
        overflow: 'hidden',
    },
    picker: {
        height: 50,
        width: '100%',
    }
});

const modalStyles = RNStyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.6)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    modalContainer: {
        backgroundColor: Palette.white,
        borderRadius: 24,
        padding: 24,
        width: '100%',
        maxWidth: 400,
        elevation: 15,
    },
    modalTitle: {
        fontSize: 20,
        fontFamily: Fonts.bold,
        color: Palette.charcoalEspresso,
        marginBottom: 8,
        textAlign: 'center',
    },
    userInfo: {
        fontSize: 13,
        color: '#666',
        marginBottom: 16,
        textAlign: 'center',
        fontFamily: Fonts.medium,
    },
    label: {
        fontSize: 14,
        fontFamily: Fonts.semiBold,
        marginBottom: 10,
        color: '#333',
    },
    buttonRow: {
        flexDirection: 'row',
        gap: 12,
    },
    cancelBtn: {
        flex: 1,
        backgroundColor: '#e0e0e0',
        padding: 12,
        borderRadius: 8,
        alignItems: 'center',
    },
    cancelBtnText: {
        fontFamily: Fonts.semiBold,
    },
    confirmBtn: {
        flex: 1,
        backgroundColor: '#d32f2f',
        padding: 12,
        borderRadius: 8,
        alignItems: 'center',
    },
    confirmBtnText: {
        color: Palette.white,
        fontFamily: Fonts.bold,
    },
    disabledBtn: {
        backgroundColor: '#ccc',
    },
});

const overlayStyles = RNStyleSheet.create({
    overlay: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0,0,0,0.5)',
        zIndex: 999,
    }
});

const mobileHeaderStyles = RNStyleSheet.create({
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingVertical: 15,
        backgroundColor: Palette.white,
        borderBottomWidth: 1,
        borderBottomColor: '#eee',
    },
    title: {
        fontSize: 18,
        fontFamily: Fonts.bold,
        color: Palette.deepObsidian,
    }
});

const localStyles = RNStyleSheet.create({
    summaryRow: { flexDirection: 'row', gap: 12, marginBottom: 16 },
    summaryBadge: { flexDirection: 'row', alignItems: 'baseline', gap: 8, backgroundColor: Palette.white, borderWidth: 1, borderColor: '#eee4d8', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10 },
    summaryCount: { fontSize: 18, fontFamily: Fonts.bold, color: Palette.deepObsidian },
    summaryLabel: { fontSize: 12, fontFamily: Fonts.medium, color: Palette.slate },
    directoryHeader: { marginBottom: 14 },
    searchField: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: '#e8e1d8', borderRadius: 9, backgroundColor: '#fff', paddingHorizontal: 12, marginBottom: 12 },
    searchInput: { flex: 1, minWidth: 0, paddingVertical: 10, fontFamily: Fonts.medium, fontSize: 14, color: Palette.deepObsidian, outlineStyle: 'none' as any },
    filterToolbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', marginBottom: 12 },
    filterPills: { flexDirection: 'row', gap: 7 },
    filterPill: { borderWidth: 1, borderColor: '#e8e1d8', backgroundColor: '#fff', borderRadius: 18, paddingHorizontal: 12, paddingVertical: 7 },
    filterPillSelected: { backgroundColor: Palette.warmCopper, borderColor: Palette.warmCopper },
    filterText: { fontSize: 12, fontFamily: Fonts.semiBold, color: Palette.body },
    filterTextSelected: { color: '#fff' },
    deactivatedToggle: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8, backgroundColor: '#f5f1eb' },
    deactivatedToggleActive: { backgroundColor: '#fff3e8' },
    deactivatedText: { fontSize: 11, fontFamily: Fonts.semiBold, color: Palette.body },
    emptyDirectory: { alignItems: 'center', justifyContent: 'center', paddingVertical: 40, paddingHorizontal: 16 },
    emptyTitle: { marginTop: 10, fontFamily: Fonts.bold, fontSize: 15, color: Palette.deepObsidian, textAlign: 'center' },
    emptyDescription: { marginTop: 5, fontFamily: Fonts.regular, fontSize: 12, color: Palette.slate, textAlign: 'center' },
    nameRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
    youBadge: { fontSize: 9, fontFamily: Fonts.bold, color: Palette.warmCopper, backgroundColor: '#fff3e8', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 5 },
    disabledControl: { opacity: 0.45 },
});