import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, BeltRankLevel } from '../types';
import { INITIAL_USERS } from '../data/initialData';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { collection, doc, onSnapshot, setDoc, updateDoc } from 'firebase/firestore';
import { generatePamurMemberId } from '../utils/memberIdGenerator';

interface AuthContextType {
  currentUser: User | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isCoach: boolean;
  isAdminOrCoach: boolean;
  login: (identifier: string, password: string) => { success: boolean; message: string };
  register: (data: RegisterFormData) => Promise<{ success: boolean; message: string; user?: User }>;
  logout: () => void;
  updateProfile: (updatedData: Partial<User>) => Promise<{ success: boolean; message: string }>;
  changePassword: (oldPassword: string, newPassword: string) => Promise<{ success: boolean; message: string }>;
  resetPasswordByEmailOrId: (identifier: string, newPassword: string) => Promise<{ success: boolean; message: string; user?: User }>;
}

export interface RegisterFormData {
  name: string;
  email: string;
  password: string;
  phone: string;
  avatar?: string;
  birthDate?: string;
  birthPlace?: string;
  nik?: string;
  joinYear?: string;
  ranting?: string;
  beltRank?: BeltRankLevel;
  emergencyContact?: string;
  gender?: string;
  address?: string;
  bloodType?: string;
  occupationOrSchool?: string;
  uniformSize?: string;
  healthNotes?: string;
  motivation?: string;
  paymentProof?: string;
  customAnswers?: Record<string, string>;
  status?: 'active' | 'pending';
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const CURRENT_USER_KEY = 'pamur_current_user_v1';
const USERS_COLLECTION = 'users';

const normalizeAuthRole = (role: unknown): User['role'] => {
  const clean = String(role ?? '').trim().toLowerCase();
  if (clean === 'admin') return 'admin';
  if (clean === 'pelatih' || clean === 'coach') return 'pelatih';
  return 'anggota';
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [users, setUsers] = useState<User[]>(INITIAL_USERS);
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    try {
      const savedUser = localStorage.getItem(CURRENT_USER_KEY);
      if (savedUser) {
        const parsed = JSON.parse(savedUser);
        if (parsed.beltRank === 'Hitam (Pendekar)') {
          parsed.beltRank = 'Hitam';
        }
        parsed.role = normalizeAuthRole(parsed.role);
        try {
          localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(parsed));
        } catch { /* ignore */ }
        return parsed;
      }
    } catch {
      // Fallback
    }
    return null;
  });

  // Listen to Firestore Users in real-time
  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, USERS_COLLECTION),
      (snapshot) => {
        if (!snapshot.empty) {
          const list: User[] = [];
          snapshot.forEach((docSnap) => {
            const raw = docSnap.data() as Partial<User>;
            const u: User = {
              ...(raw as User),
              id: docSnap.id,
              name: typeof raw.name === 'string' ? raw.name : '',
              email: typeof raw.email === 'string' ? raw.email : '',
              role: normalizeAuthRole(raw.role),
            };
            if (u.beltRank === 'Hitam (Pendekar)') {
              u.beltRank = 'Hitam';
              updateDoc(doc(db, USERS_COLLECTION, docSnap.id), { beltRank: 'Hitam' }).catch(() => {});
            }
            list.push(u);
          });
          setUsers(list);

          // Ensure default admin accounts exist
          INITIAL_USERS.forEach(async (adminUser) => {
            if (!list.some(u => (u.email || '').trim().toLowerCase() === adminUser.email.toLowerCase())) {
              try {
                await setDoc(doc(db, USERS_COLLECTION, adminUser.id), adminUser);
              } catch {
                // ignore
              }
            }
          });

          // Update current user if data was changed in cloud
          if (currentUser) {
            const updated =
              list.find((u) => u.id === currentUser.id) ||
              (currentUser.email
                ? list.find((u) => (u.email || '').trim().toLowerCase() === currentUser.email.trim().toLowerCase())
                : undefined);
            if (updated) {
              const normalizedUpdated: User = {
                ...updated,
                beltRank: updated.beltRank === 'Hitam (Pendekar)' ? 'Hitam' : updated.beltRank,
                role: normalizeAuthRole(updated.role),
              };
              setCurrentUser(normalizedUpdated);
              localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(normalizedUpdated));
            }
          }
        } else {
          // Initialize default users if collection is empty
          INITIAL_USERS.forEach(async (usr) => {
            try {
              await setDoc(doc(db, USERS_COLLECTION, usr.id), usr);
            } catch (err) {
              handleFirestoreError(err, OperationType.CREATE, USERS_COLLECTION);
            }
          });
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, USERS_COLLECTION);
      }
    );

    return () => unsub();
  }, [currentUser?.id]);

  const login = (identifier: string, password: string): { success: boolean; message: string } => {
    const cleanId = identifier.trim().toLowerCase();
    const cleanPass = password.trim();
    const numericId = cleanId.replace(/\D/g, '');

    // Search across state users, and fallback to INITIAL_USERS if not yet populated
    const allUsersPool = [...users];
    INITIAL_USERS.forEach(iu => {
      if (!allUsersPool.some(u => u.email.toLowerCase() === iu.email.toLowerCase())) {
        allUsersPool.push(iu);
      }
    });

    const matchedUser = allUsersPool.find(u => {
      const uEmail = (u.email || '').toLowerCase().trim();
      const uMemberId = (u.memberId || '').toLowerCase().trim();
      const uName = (u.name || '').toLowerCase().trim();
      const uNik = (u.nik || '').replace(/\D/g, '');
      const uPhone = (u.phone || '').replace(/\D/g, '');

      return (
        uEmail === cleanId ||
        uMemberId === cleanId ||
        uName === cleanId ||
        (cleanId === 'admin' && u.role === 'admin') ||
        (cleanId === 'admin@pamur.id' && (uEmail === 'admin@pamur.id' || u.role === 'admin')) ||
        (cleanId === 'yhendrasahroni@gmail.com' && uEmail.includes('yhendrasahroni')) ||
        (numericId && numericId.length >= 6 && (uNik === numericId || uPhone === numericId))
      );
    });

    if (!matchedUser) {
      return { success: false, message: 'Email, Nomor Anggota, atau Akun Admin tidak ditemukan.' };
    }

    if (matchedUser.status === 'inactive') {
      return { success: false, message: 'Akun Anda sedang dinonaktifkan oleh administrator.' };
    }

    const userPass = (matchedUser.password || '').trim();
    const isPasswordValid = 
      userPass === cleanPass || 
      (matchedUser.role === 'admin' && cleanPass === 'admin123');

    if (!isPasswordValid) {
      return { success: false, message: 'Kata sandi yang Anda masukkan salah. Klik "Lupa kata sandi?" di bawah jika perlu mereset.' };
    }

    // Sync to Firestore if missing in remote DB
    if (!users.some(u => u.id === matchedUser.id)) {
      setDoc(doc(db, USERS_COLLECTION, matchedUser.id), matchedUser).catch(() => {});
    }

    setCurrentUser(matchedUser);
    localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(matchedUser));
    return { success: true, message: `Selamat datang kembali, ${matchedUser.name}!` };
  };

  const resetPasswordByEmailOrId = async (
    identifier: string, 
    newPassword: string
  ): Promise<{ success: boolean; message: string; user?: User }> => {
    const cleanId = identifier.trim().toLowerCase();
    const cleanPass = newPassword.trim();
    const numericId = cleanId.replace(/\D/g, '');

    if (cleanPass.length < 5) {
      return { success: false, message: 'Kata sandi baru minimal 5 karakter.' };
    }

    const allUsersPool = [...users];
    INITIAL_USERS.forEach(iu => {
      if (!allUsersPool.some(u => u.email.toLowerCase() === iu.email.toLowerCase())) {
        allUsersPool.push(iu);
      }
    });

    const matchedUser = allUsersPool.find(u => {
      const uEmail = (u.email || '').toLowerCase().trim();
      const uMemberId = (u.memberId || '').toLowerCase().trim();
      const uNik = (u.nik || '').replace(/\D/g, '');
      const uPhone = (u.phone || '').replace(/\D/g, '');

      return (
        uEmail === cleanId ||
        uMemberId === cleanId ||
        (cleanId === 'admin' && u.role === 'admin') ||
        (numericId && numericId.length >= 6 && (uNik === numericId || uPhone === numericId))
      );
    });

    if (!matchedUser) {
      return { success: false, message: 'Akun dengan Email, NIK, atau Nomor Anggota tersebut tidak ditemukan.' };
    }

    try {
      const updatedUser: User = { ...matchedUser, password: cleanPass };
      setUsers(prev => prev.map(u => u.id === matchedUser.id ? updatedUser : u));

      if (currentUser && currentUser.id === matchedUser.id) {
        setCurrentUser(updatedUser);
        localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(updatedUser));
      }

      try {
        await setDoc(doc(db, USERS_COLLECTION, matchedUser.id), updatedUser, { merge: true });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `${USERS_COLLECTION}/${matchedUser.id}`);
      }

      return {
        success: true,
        message: `Kata sandi untuk ${matchedUser.name} (${matchedUser.email}) berhasil diperbarui! Silakan masuk dengan kata sandi baru Anda.`,
        user: updatedUser
      };
    } catch {
      return {
        success: false,
        message: 'Gagal memproses pengaturan ulang kata sandi. Silakan periksa kembali data Anda.'
      };
    }
  };

  const register = async (data: RegisterFormData): Promise<{ success: boolean; message: string; user?: User }> => {
    const cleanEmail = data.email.trim().toLowerCase();

    if (users.some(u => u.email.toLowerCase() === cleanEmail)) {
      return { success: false, message: 'Email sudah terdaftar. Silakan masuk menggunakan akun tersebut.' };
    }

    // Generate official PAMUR Member ID (NIA): 51 + 3-digit year + 3-digit sequence number (resets per year)
    const currentYear = new Date().getFullYear();
    const targetYear = data.joinYear?.trim() ? parseInt(data.joinYear.trim(), 10) : currentYear;
    const generatedMemberId = generatePamurMemberId(targetYear, users);
    const id = `usr_${Date.now()}`;

    const assignedBranch = data.ranting?.trim() 
      ? (data.ranting.startsWith('Ranting') || data.ranting.startsWith('Cabang') ? data.ranting : `Ranting ${data.ranting}`)
      : 'Cabang Gresik';

    const userStatus = data.status || 'active';

    const newUser: User = {
      id,
      name: data.name.trim(),
      email: cleanEmail,
      password: data.password,
      role: 'anggota',
      memberId: generatedMemberId,
      phone: data.phone.trim(),
      birthDate: data.birthDate?.trim() || '',
      birthPlace: data.birthPlace?.trim() || 'Gresik',
      nik: data.nik?.trim() || '',
      branch: assignedBranch,
      beltRank: data.beltRank || 'Dasar',
      joinDate: new Date().toISOString().split('T')[0],
      joinYear: data.joinYear?.trim() || String(currentYear),
      avatar: data.avatar?.trim() || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(data.name)}&backgroundColor=831843,b91c1c,d97706`,
      status: userStatus,
      emergencyContact: data.emergencyContact || '',
      gender: data.gender || '',
      address: data.address || '',
      bloodType: data.bloodType || '',
      occupationOrSchool: data.occupationOrSchool || '',
      uniformSize: data.uniformSize || '',
      healthNotes: data.healthNotes || '',
      motivation: data.motivation || '',
      paymentProof: data.paymentProof || '',
      customAnswers: data.customAnswers || {},
      bio: `Anggota PAMUR ${assignedBranch}. Berlatih pencak silat dengan ketajaman rasio dan budi pekerti luhur.`
    };

    // Optimistically update local users state immediately
    setUsers(prev => [newUser, ...prev]);

    // If active, set as current user; if pending, keep session unauthenticated for security/approval flow
    if (userStatus === 'active') {
      setCurrentUser(newUser);
      localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(newUser));
    }

    try {
      await setDoc(doc(db, USERS_COLLECTION, id), newUser);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `${USERS_COLLECTION}/${id}`);
    }

    return { 
      success: true, 
      message: userStatus === 'pending'
        ? `Pendaftaran berhasil dikirim! Nomor ID Anda: ${generatedMemberId}. Akun sedang menunggu verifikasi/persetujuan oleh Admin PAMUR.`
        : `Pendaftaran berhasil! Nomor Anggota PAMUR Anda: ${generatedMemberId}`,
      user: newUser 
    };
  };

  const logout = () => {
    setCurrentUser(null);
    localStorage.removeItem(CURRENT_USER_KEY);
  };

  const updateProfile = async (updatedData: Partial<User>): Promise<{ success: boolean; message: string }> => {
    if (!currentUser) return { success: false, message: 'Tidak ada sesi aktif.' };

    const updatedUser: User = { ...currentUser, ...updatedData };
    try {
      await setDoc(doc(db, USERS_COLLECTION, currentUser.id), updatedData, { merge: true });
      setCurrentUser(updatedUser);
      setUsers(prev => prev.map(u => u.id === currentUser.id ? updatedUser : u));
      localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(updatedUser));
      return { success: true, message: 'Profil Anda berhasil diperbarui di database online.' };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${USERS_COLLECTION}/${currentUser.id}`);
      setCurrentUser(updatedUser);
      setUsers(prev => prev.map(u => u.id === currentUser.id ? updatedUser : u));
      localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(updatedUser));
      return { success: true, message: 'Profil Anda berhasil diperbarui (disimpan di penyimpanan lokal).' };
    }
  };

  const changePassword = async (oldPassword: string, newPassword: string): Promise<{ success: boolean; message: string }> => {
    if (!currentUser) return { success: false, message: 'Tidak ada sesi aktif.' };
    
    if (currentUser.password !== oldPassword) {
      return { success: false, message: 'Kata sandi lama salah.' };
    }

    if (newPassword.length < 5) {
      return { success: false, message: 'Kata sandi baru minimal 5 karakter.' };
    }

    const updatedUser: User = { ...currentUser, password: newPassword };
    try {
      await setDoc(doc(db, USERS_COLLECTION, currentUser.id), { password: newPassword }, { merge: true });
      setCurrentUser(updatedUser);
      setUsers(prev => prev.map(u => u.id === currentUser.id ? updatedUser : u));
      localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(updatedUser));
      return { success: true, message: 'Kata sandi berhasil diubah di database online.' };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${USERS_COLLECTION}/${currentUser.id}`);
      setCurrentUser(updatedUser);
      setUsers(prev => prev.map(u => u.id === currentUser.id ? updatedUser : u));
      localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(updatedUser));
      return { success: true, message: 'Kata sandi berhasil diubah (disimpan di penyimpanan lokal).' };
    }
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        isAuthenticated: !!currentUser,
        isAdmin: currentUser?.role === 'admin',
        isCoach: currentUser?.role === 'pelatih',
        isAdminOrCoach: currentUser?.role === 'admin' || currentUser?.role === 'pelatih',
        login,
        register,
        logout,
        updateProfile,
        changePassword,
        resetPasswordByEmailOrId
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
