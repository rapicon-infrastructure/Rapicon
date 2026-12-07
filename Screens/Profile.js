import { useEffect, useState } from "react";
import {
    ActivityIndicator, Alert, KeyboardAvoidingView, Platform,  ScrollView,
    StyleSheet, Text, TextInput,
    TouchableOpacity, View
} from "react-native";
import { userService } from "../Service/UserService";
import { getAuthData, clearAll } from "../utils/authStorage";
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useNavigation } from "@react-navigation/native";
import ConfirmModal from "../Components/ConfirmModal";
import { SafeAreaView } from "react-native-safe-area-context";
import Toast from 'react-native-toast-message';
import { useAuth } from "../utils/AuthContext";

const Profile = () => {

    const navigation = useNavigation();
    const { updateUser, signOut } = useAuth(); // get updateUser from AuthContext
 
    const [user, setUser] = useState({
        id: '',
        fullName: '',
        phone: '',
        email: '',
        streetAddress: '',
        city: '',
        state: '',
        country: '',
        zipCode: '',
    });

    const [originalUser, setOriginalUser] = useState(null); // for Cancel discard
    const [isEditable, setIsEditable] = useState(false);
    const [loading, setLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);     // prevent double-tap save
    const [isDeleting, setIsDeleting] = useState(false); // prevent double-tap delete
    const [error, setError] = useState(null);

    const [modalVisible, setModalVisible] = useState(false);
    const [modalType, setModalType] = useState('confirm');
    const [otp, setOtp] = useState('');

    const handleOnChange = (key, value) => {
        setUser({ ...user, [key]: value });
    };

    useEffect(() => {
        const init = async () => {
            try {
                const authData = await getAuthData();

                if (!authData?.userId) {
                    setError('User ID not found. Please login again.');
                    return;
                }

                await fetchUserProfile(authData.userId);
            } catch (err) {
                setError(err.message || 'Failed to fetch user data.');
            } finally {
                setLoading(false); // single owner of loading
            }
        };

        init();
    }, []);

    const fetchUserProfile = async (userId) => {
        const userData = await userService.getUserById(userId);
        const safeUser = {
            id: userData.id ?? '',
            fullName: userData.fullName ?? '',
            phone: userData.phone ?? originalUser?.phone ?? '',
            email: userData.email ?? '',
            streetAddress: userData.streetAddress ?? '',
            city: userData.city ?? '',
            state: userData.state ?? '',
            country: userData.country ?? '',
            zipCode: userData.zipCode ?? '',
        };
        setUser(safeUser);
        setOriginalUser(safeUser);
    };

    if (loading) {
        return (
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                <ActivityIndicator size={32} />
            </View>
        );
    }

    if (error) {
        return (
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 }}>
                <Text style={{ color: 'red', textAlign: 'center' }}>{error}</Text>
            </View>
        );
    }

    const handleEdit = () => {
        setOriginalUser(user); // fresh snapshot when edit starts
        setIsEditable(true);
    };

    const handleCancel = () => {
        setUser(originalUser); // discard changes
        setIsEditable(false);
    };

    const handleSave = async () => {
        if (isSaving) return;

        if (!user.fullName?.trim()) {
            Toast.show({ type: 'error', text1: 'Error', text2: 'Name cannot be empty.' });
            return;
        }
        if (user.email && !/\S+@\S+\.\S+/.test(user.email)) {
            Toast.show({ type: 'error', text1: 'Error', text2: 'Please enter a valid email.' });
            return;
        }

        setIsSaving(true);
        try {
            const result = await userService.updateUser(user);
            const updatedUser = result.user; // server's confirmed version
            setUser(updatedUser);
            setOriginalUser(updatedUser);
            await updateUser(updatedUser.fullName); // update context with latest user data
            setIsEditable(false);
            Toast.show({ type: 'success', text1: 'Success', text2: result.message });
        } catch (err) {
            Toast.show({
                type: 'error',
                text1: 'Error',
                text2: err.message || 'Failed to update profile. Please try again.',
            });
        } finally {
            setIsSaving(false);
        }
    };

    const handleDelete = () => {
        if (isDeleting) return; // guard double-tap
        setModalType('confirm');
        setModalVisible(true);
    };

    const askOTP = async () => {
        if (!user.phone?.trim()) {
            Toast.show({ type: 'error', text1: 'Error', text2: 'Phone number not found. Please contact support.' });
            return;
        }

        setOtp('');

        try {
            await userService.sendOTP(user.phone.trim());
            setModalType('prompt');
            setModalVisible(true);
        } catch (err) {
            Toast.show({
                type: 'error',
                text1: 'Error',
                text2: err.message || 'Failed to send OTP. Please try again.',
            });
        }
    };

    const handleConfirm = () => {
        setModalVisible(false);

        if (modalType === 'confirm') {
            askOTP();
        } else {
            if (!otp.trim()) {
                Toast.show({ type: 'error', text1: 'Error', text2: 'Please enter the OTP.' });
                return;
            }
            deleteAccount(otp.trim());
        }
    };

    const deleteAccount = async (otpValue) => {
        setIsDeleting(true);
        try {
            const result = await userService.deleteUser({ otp: otpValue });
            Toast.show({
                type: 'success',
                text1: 'Success',
                text2: result?.message || 'Account deleted successfully.',
            });
            await signOut(); // clear auth data and navigate to welcome screen
        } catch (err) {
            Toast.show({
                type: 'error',
                text1: 'Error',
                text2: err.message || 'Failed to delete account. Please try again.',
            });
        } finally {
            setIsDeleting(false);
        }
    };

    const hasUnsavedChanges = () => {
        if (!originalUser) return false;
        return JSON.stringify(user) !== JSON.stringify(originalUser);
    };

    const handleGoBack = () => {
        if (isEditable && hasUnsavedChanges()) {
            Alert.alert(
                'Discard changes?',
                'You have unsaved changes. Are you sure you want to leave without saving?',
                [
                    { text: 'Keep editing', style: 'cancel' },
                    {
                        text: 'Discard',
                        style: 'destructive',
                        onPress: () => {
                            setUser(originalUser); // discard edits
                            setIsEditable(false);
                            navigation.goBack();
                        },
                    },
                ]
            );
        } else {
            navigation.goBack();
        }
    };

    return (
        <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: '#1A3A5C' }}>
            <View style={{ flex: 1, backgroundColor: '#F8F9FB' }}>
                <KeyboardAvoidingView
                    style={{ flex: 1 }}
                    behavior = { Platform.OS === 'ios' ? 'padding' : 'height' }
                >
                    <ScrollView 
                        contentContainerStyle={[styles.container, { paddingBottom: 40 }]} 
                        showsVerticalScrollIndicator={false}
                        keyboardShouldPersistTaps="handled"
                    >

                        {/* ── Header ── */}
                        <View style={styles.header}>
                            <TouchableOpacity style={styles.touchableOpacity} onPress={handleGoBack}>
                                <Ionicons name="chevron-back" size={22} color='#1A2233' />
                            </TouchableOpacity>

                            <Text style={styles.title}>My Profile</Text>

                            {/* edit icon hidden while editing */}
                            {!isEditable && (
                                <TouchableOpacity style={styles.editIcon} onPress={handleEdit}>
                                    <Ionicons name="create-outline" size={22} color='#1A2233' />
                                </TouchableOpacity>
                            )}
                            {/* placeholder keeps header layout stable when icon hides */}
                            {isEditable && <View style={styles.editIcon} />}
                        </View>

                        {/* ── Fields ── */}
                        <Text style={styles.heading}>Name</Text>
                        <TextInput
                            style={[styles.inputBox, { borderColor: isEditable ? '#000' : '#ccc' }]}
                            value={user.fullName}
                            editable={isEditable}
                            placeholder="Enter name"
                            onChangeText={(text) => handleOnChange('fullName', text)}
                        />

                        <Text style={styles.heading}>Phone</Text>
                        <TextInput
                            style={[styles.inputBox, { borderColor: '#ccc' }]}
                            value={user.phone}
                            editable={false}
                            placeholder="Enter phone"
                        />

                        <Text style={styles.heading}>Email</Text>
                        <TextInput
                            style={[styles.inputBox, { borderColor: isEditable ? '#000' : '#ccc' }]}
                            value={user.email}
                            editable={isEditable}
                            placeholder="Enter email"
                            keyboardType="email-address"
                            autoCapitalize="none"
                            onChangeText={(text) => handleOnChange('email', text)}
                        />

                        <Text style={styles.heading}>Street</Text>
                        <TextInput
                            style={[styles.inputBox, { borderColor: isEditable ? '#000' : '#ccc' }]}
                            value={user.streetAddress}
                            editable={isEditable}
                            placeholder="Enter street"
                            onChangeText={(text) => handleOnChange('streetAddress', text)}
                        />

                        <Text style={styles.heading}>City</Text>
                        <TextInput
                            style={[styles.inputBox, { borderColor: isEditable ? '#000' : '#ccc' }]}
                            value={user.city}
                            editable={isEditable}
                            placeholder="Enter city"
                            onChangeText={(text) => handleOnChange('city', text)}
                        />

                        <Text style={styles.heading}>State</Text>
                        <TextInput
                            style={[styles.inputBox, { borderColor: isEditable ? '#000' : '#ccc' }]}
                            value={user.state}
                            editable={isEditable}
                            placeholder="Enter state"
                            onChangeText={(text) => handleOnChange('state', text)}
                        />

                        <Text style={styles.heading}>Country</Text>
                        <TextInput
                            style={[styles.inputBox, { borderColor: isEditable ? '#000' : '#ccc' }]}
                            value={user.country}
                            editable={isEditable}
                            placeholder="Enter country"
                            onChangeText={(text) => handleOnChange('country', text)}
                        />

                        <Text style={styles.heading}>Pincode</Text>
                        <TextInput
                            style={[styles.inputBox, { borderColor: isEditable ? '#000' : '#ccc' }]}
                            value={user.zipCode}
                            editable={isEditable}
                            placeholder="Enter pincode"
                            keyboardType="numeric"
                            onChangeText={(text) => handleOnChange('zipCode', text)}
                        />

                        {/* ── Action buttons ── */}
                        {isEditable ? (
                            // Save/Cancel row — completely separate from Delete
                            <View style={styles.editButtonRow}>
                                <TouchableOpacity
                                    style={[styles.secondaryButton, { opacity: isSaving ? 0.5 : 1 }]}
                                    onPress={handleCancel}
                                    disabled={isSaving}
                                >
                                    <Text style={styles.secondaryButtonText}>Cancel</Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    style={[styles.primaryButton, { opacity: isSaving ? 0.5 : 1 }]}
                                    onPress={handleSave}
                                    disabled={isSaving}
                                >
                                    <Text style={styles.primaryButtonText}>
                                        {isSaving ? 'Saving...' : 'Save'}
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        ) : (
                            // Delete button only shown in view mode
                            <View style={styles.deleteSection}>
                                <TouchableOpacity
                                    style={[styles.deleteButton, { opacity: isDeleting ? 0.5 : 1 }]}
                                    onPress={handleDelete}
                                    disabled={isDeleting}
                                >
                                    <Ionicons name="trash-outline" size={16} color="#DC2626" style={{ marginRight: 6 }} />
                                    <Text style={styles.btnText}>
                                        {isDeleting ? 'Deleting...' : 'Delete Account'}
                                    </Text>
                                </TouchableOpacity>
                                <Text style={styles.deleteWarning}>
                                    Deleting your account will remove all your orders and all activities.
                                </Text>
                            </View>
                        )}

                    </ScrollView>
                </KeyboardAvoidingView>
            </View>

            <ConfirmModal
                visible={modalVisible}
                message={
                    modalType === 'confirm'
                        ? 'Warning: This action is permanent. Are you sure you want to delete your account?'
                        : 'We have sent an OTP to your registered number.'
                }
                type={modalType}
                title={modalType === 'confirm' ? 'Confirm' : 'Enter OTP'}
                inputValue={otp}
                setInputValue={setOtp}
                onConfirm={handleConfirm}
                onCancel={() => setModalVisible(false)}
            />
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({

    container: {
        backgroundColor: '#F8F9FB',
        alignItems: 'center',
    },

    header: {
        width: '100%',
        height: 70,
        backgroundColor: '#F8F9FB',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexDirection: 'row',
        padding: 10,
    },

    heading: {
        fontSize: 16,
        fontWeight: '500',
        alignSelf: 'flex-start',
        marginStart: 22,
        marginTop: 10,
        color: '#1A3A5C',
    },

    inputBox: {
        width: '90%',
        borderWidth: 0.5,
        padding: 10,
        borderRadius: 12,
        fontSize: 14,
        backgroundColor: '#FFFFFF',
        marginTop: 5,
        color: '#000000',
        borderColor: '#E2E8F0',
    },

    // Save/Cancel side-by-side row
    editButtonRow: {
        flexDirection: 'row',
        width: '90%',
        gap: 12,
        marginTop: 24,
        marginBottom: 10,
    },

    secondaryButton: {
        flex: 1,
        padding: 12,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#CBD5E1',
        backgroundColor: '#FFFFFF',
        alignItems: 'center',
    },

    secondaryButtonText: {
        fontSize: 15,
        fontWeight: '600',
        color: '#64748B',
    },

    primaryButton: {
        flex: 1,
        padding: 12,
        borderRadius: 12,
        backgroundColor: '#1A3A5C',
        alignItems: 'center',
    },

    primaryButtonText: {
        fontSize: 15,
        fontWeight: '600',
        color: '#FFFFFF',
    },

    // Delete lives in its own section
    deleteSection: {
        width: '90%',
        alignItems: 'center',
        marginTop: 24,
    },

    deleteButton: {
        width: '100%',
        padding: 12,
        borderRadius: 12,
        backgroundColor: '#FEF2F2',
        borderWidth: 1,
        borderColor: '#FECACA',
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
    },

    btnText: {
        fontSize: 15,
        fontWeight: '600',
        color: '#DC2626',
    },

    deleteWarning: {
        fontSize: 14,
        color: '#6B6560',
        fontWeight: '400',
        paddingTop: 8,
    },

    editIcon: {
        width: 28,
    },

    touchableOpacity: {
        borderRadius: 8,
        padding: 3,
    },

    title: {
        fontSize: 16,
        fontWeight: '600',
        color: '#1A2233',
        marginTop: 20,
    },
});

export default Profile;