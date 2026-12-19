import React, { createContext, useContext, useState, useEffect } from 'react';
import { 
  Article, 
  TrainingSchedule, 
  TrainingRegistration, 
  User, 
  UserRole,
  RegistrationStatus,
  AppConfig,
  BranchInfo,
  BeltInfo,
  RegistrationFormConfig,
  CustomFormField,
  KTACardConfig,
  ArticleComment,
  PasswordResetRequest,
  GalleryPhoto,
  StudentEvaluation
} from '../types';
import { 
  INITIAL_ARTICLES, 
  INITIAL_SCHEDULES, 
  INITIAL_REGISTRATIONS, 
  INITIAL_USERS,
  INITIAL_ARTICLE_COMMENTS,
  INITIAL_PASSWORD_RESET_REQUESTS,
  INITIAL_GALLERY_PHOTOS,
  DEFAULT_APP_CONFIG,
  DEFAULT_REGISTRATION_CONFIG,
  DEFAULT_KTA_CONFIG,
  BRANCHES_LIST,
  BELT_RANKS
} from '../data/initialData';
import { generatePamurMemberId } from '../utils/memberIdGenerator';
import { 
  db, 
  handleFirestoreError, 
  OperationType 
} from '../lib/firebase';
import { 
  collection, 
  doc, 
  getDoc,
  onSnapshot, 
  setDoc, 
  updateDoc, 
  deleteDoc 
} from 'firebase/firestore';

interface DataContextType {
  articles: Article[];
  comments: ArticleComment[];
  schedules: TrainingSchedule[];
  registrations: TrainingRegistration[];
  users: User[];
  branches: BranchInfo[];
  beltRanks: BeltInfo[];
  passwordResetRequests: PasswordResetRequest[];
  galleryPhotos: GalleryPhoto[];
  studentEvaluations: StudentEvaluation[];
  config: AppConfig;
  registrationConfig: RegistrationFormConfig;
  ktaConfig: KTACardConfig;
  isCloudSynced: boolean;
  quotaExceeded: boolean;
  isLoading: boolean;

  // Gallery Photos Documentation CRUD
  createGalleryPhoto: (photoData: Omit<GalleryPhoto, 'id' | 'createdAt' | 'createdAtTimestamp' | 'likes'>) => Promise<{ success: boolean; message: string; photo?: GalleryPhoto }>;
  updateGalleryPhoto: (id: string, photoData: Partial<GalleryPhoto>) => Promise<{ success: boolean; message: string }>;
  deleteGalleryPhoto: (id: string) => Promise<{ success: boolean; message: string }>;
  likeGalleryPhoto: (id: string) => Promise<void>;
  
  // Registration Customization & Settings
  updateRegistrationConfig: (newConfig: Partial<RegistrationFormConfig>) => Promise<{ success: boolean; message: string }>;
  addCustomField: (field: Omit<CustomFormField, 'id'>) => Promise<{ success: boolean; message: string }>;
  updateCustomField: (fieldId: string, updatedField: Partial<CustomFormField>) => Promise<{ success: boolean; message: string }>;
  deleteCustomField: (fieldId: string) => Promise<{ success: boolean; message: string }>;
  resetRegistrationConfigToDefault: () => Promise<{ success: boolean; message: string }>;

  // KTA Design Customization
  updateKTAConfig: (newConfig: Partial<KTACardConfig>) => Promise<{ success: boolean; message: string }>;
  resetKTAConfigToDefault: () => Promise<{ success: boolean; message: string }>;

  // Belt Ranks CRUD & Ordering
  createBeltRank: (beltData: Omit<BeltInfo, 'id' | 'order'>) => Promise<{ success: boolean; message: string; belt?: BeltInfo }>;
  updateBeltRank: (id: string, updatedData: Partial<BeltInfo>, oldLevelName?: string) => Promise<{ success: boolean; message: string }>;
  reorderBeltRank: (id: string, direction: 'up' | 'down') => Promise<{ success: boolean; message: string }>;
  moveBeltRankToPosition: (id: string, targetOrder: number) => Promise<{ success: boolean; message: string }>;
  deleteBeltRank: (id: string) => Promise<{ success: boolean; message: string }>;
  resetBeltRanksToDefault: () => Promise<{ success: boolean; message: string }>;

  // App Config & Branding CRUD
  updateConfig: (newConfig: Partial<AppConfig>) => Promise<{ success: boolean; message: string }>;

  // Branches / Ranting CRUD
  createBranch: (branchData: Omit<BranchInfo, 'id'>) => Promise<{ success: boolean; message: string; branch?: BranchInfo }>;
  updateBranch: (id: string, branchData: Partial<BranchInfo>) => Promise<{ success: boolean; message: string }>;
  deleteBranch: (id: string) => Promise<{ success: boolean; message: string }>;

  // Articles CRUD & Comments
  createArticle: (articleData: Omit<Article, 'id' | 'createdAt' | 'views'>) => Promise<{ success: boolean; message: string; article?: Article }>;
  updateArticle: (id: string, articleData: Partial<Article>) => Promise<{ success: boolean; message: string }>;
  deleteArticle: (id: string) => Promise<{ success: boolean; message: string }>;
  incrementArticleViews: (id: string) => Promise<void>;
  addArticleComment: (commentData: Omit<ArticleComment, 'id' | 'createdAt' | 'createdAtTimestamp'>) => Promise<{ success: boolean; message: string; comment?: ArticleComment }>;
  deleteArticleComment: (commentId: string) => Promise<{ success: boolean; message: string }>;
  getArticleComments: (articleId: string) => ArticleComment[];

  // Schedules CRUD
  createSchedule: (scheduleData: Omit<TrainingSchedule, 'id' | 'currentEnrolled'>) => Promise<{ success: boolean; message: string; schedule?: TrainingSchedule }>;
  updateSchedule: (id: string, scheduleData: Partial<TrainingSchedule>) => Promise<{ success: boolean; message: string }>;
  deleteSchedule: (id: string) => Promise<{ success: boolean; message: string }>;

  // Training Online Registration
  registerForTraining: (scheduleId: string, user: User, notes?: string) => Promise<{ success: boolean; message: string; registration?: TrainingRegistration }>;
  cancelRegistration: (registrationId: string) => Promise<{ success: boolean; message: string }>;
  updateRegistrationStatus: (registrationId: string, status: RegistrationStatus) => Promise<{ success: boolean; message: string }>;
  getUserRegistrations: (userId: string) => TrainingRegistration[];

  // Student Attendance & Progress Evaluations (Evaluated by Admin / Pelatih)
  saveStudentEvaluation: (data: Omit<StudentEvaluation, 'id' | 'averageScore' | 'createdAtTimestamp'> & { id?: string }) => Promise<{ success: boolean; message: string; evaluation?: StudentEvaluation }>;
  deleteStudentEvaluation: (id: string) => Promise<{ success: boolean; message: string }>;
  getStudentEvaluations: (studentId: string) => StudentEvaluation[];

  // Password Reset Admin Verification & OTP Flow
  requestPasswordReset: (identifier: string, proposedPassword: string, reason?: string, contactPhone?: string) => Promise<{ success: boolean; message: string; request?: PasswordResetRequest }>;
  requestPasswordResetOTP: (identifier: string) => Promise<{ 
    success: boolean; 
    message: string; 
    otpCode?: string; 
    expiresAt?: number; 
    user?: { id: string; name: string; email: string; phone: string; memberId?: string } 
  }>;
  verifyPasswordResetOTP: (identifier: string, code: string) => Promise<{ success: boolean; message: string }>;
  completePasswordResetWithOTP: (identifier: string, code: string, newPassword: string) => Promise<{ success: boolean; message: string }>;
  approvePasswordReset: (requestId: string, adminNotes?: string) => Promise<{ success: boolean; message: string }>;
  rejectPasswordReset: (requestId: string, adminNotes?: string) => Promise<{ success: boolean; message: string }>;
  deletePasswordResetRequest: (requestId: string) => Promise<{ success: boolean; message: string }>;

  // Admin User & Password Management
  adminUpdateUser: (userId: string, updatedData: Partial<User>) => Promise<{ success: boolean; message: string }>;
  adminChangeUserRole: (userId: string, newRole: UserRole) => Promise<{ success: boolean; message: string }>;
  adminResetPassword: (userId: string, newPassword: string) => Promise<{ success: boolean; message: string }>;
  adminCreateUser: (userData: Omit<User, 'id'>) => Promise<{ success: boolean; message: string; user?: User }>;
  adminDeleteUser: (userId: string) => Promise<{ success: boolean; message: string }>;
  adminBulkImportMembers: (membersData: Array<Partial<User> & { name: string; email?: string }>) => Promise<{ success: boolean; count: number; users: User[]; message: string; results?: Array<{ member: User; generatedPassword: string }> }>;
  deleteDemoAccounts: () => Promise<{ success: boolean; count: number; message: string }>;

  // System Helpers
  resetAllDataToDefault: () => Promise<void>;
}

const DataContext = createContext<DataContextType | undefined>(undefined);

const ARTICLES_COLLECTION = 'articles';
const COMMENTS_COLLECTION = 'article_comments';
const SCHEDULES_COLLECTION = 'training_schedules';
const REGISTRATIONS_COLLECTION = 'training_registrations';
const USERS_COLLECTION = 'users';
const BRANCHES_COLLECTION = 'branches';
const BELT_RANKS_COLLECTION = 'belt_ranks';
const PASSWORD_RESETS_COLLECTION = 'password_reset_requests';
const GALLERY_COLLECTION = 'gallery_photos';
const STUDENT_EVALUATIONS_COLLECTION = 'student_evaluations';
const SETTINGS_COLLECTION = 'settings';
const CONFIG_DOC_ID = 'app_config';
const REGISTRATION_CONFIG_DOC_ID = 'registration_config';
const KTA_CONFIG_DOC_ID = 'kta_config';
const LOCAL_CONFIG_KEY = 'pamur_app_config_v2';
const LOCAL_REGISTRATION_CONFIG_KEY = 'pamur_registration_config_v1';
const LOCAL_KTA_CONFIG_KEY = 'pamur_kta_config_v2';
const LOCAL_ARTICLES_KEY = 'pamur_cached_articles_v2';
const LOCAL_COMMENTS_KEY = 'pamur_cached_comments_v2';
const LOCAL_SCHEDULES_KEY = 'pamur_cached_schedules_v2';
const LOCAL_REGISTRATIONS_KEY = 'pamur_cached_registrations_v2';
const LOCAL_USERS_KEY = 'pamur_cached_users_v2';
const LOCAL_BRANCHES_KEY = 'pamur_cached_branches_v2';
const LOCAL_BELT_RANKS_KEY = 'pamur_cached_belt_ranks_v2';
const LOCAL_PASSWORD_RESETS_KEY = 'pamur_cached_password_resets_v2';
const LOCAL_GALLERY_KEY = 'pamur_cached_gallery_photos_v1';
const LOCAL_STUDENT_EVALUATIONS_KEY = 'pamur_cached_student_evaluations_v1';

const normalizeRoleValue = (role: unknown): UserRole => {
  const clean = String(role ?? '').trim().toLowerCase();
  if (clean === 'admin') return 'admin';
  if (clean === 'pelatih' || clean === 'coach') return 'pelatih';
  return 'anggota';
};

const normalizeUserDoc = (raw: Partial<User>, docId?: string): User => {
  const canonicalId = (docId || raw.id || '').trim();
  return {
    ...raw,
    id: canonicalId,
    name: typeof raw.name === 'string' ? raw.name : '',
    email: typeof raw.email === 'string' ? raw.email : '',
    password: typeof raw.password === 'string' ? raw.password : '',
    role: normalizeRoleValue(raw.role),
    memberId: typeof raw.memberId === 'string' ? raw.memberId : '',
    phone: typeof raw.phone === 'string' ? raw.phone : '',
    branch: typeof raw.branch === 'string' ? raw.branch : '',
    beltRank: typeof raw.beltRank === 'string' && raw.beltRank ? raw.beltRank : 'Putih',
    joinDate: typeof raw.joinDate === 'string' ? raw.joinDate : '',
    status: raw.status === 'pending' || raw.status === 'inactive' ? raw.status : 'active',
  } as User;
};

const stripUndefinedFields = (obj: Record<string, any>): Record<string, any> => {
  const cleaned: Record<string, any> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      cleaned[k] = v;
    }
  }
  return cleaned;
};

const isNotFoundFirestoreError = (error: unknown): boolean => {
  const code = (error as { code?: string })?.code || '';
  const msg = error instanceof Error ? error.message : String(error);
  return code === 'not-found' || msg.includes('No document to update');
};

const formatFirestoreWriteError = (error: unknown, fallback: string): string => {
  const code = (error as { code?: string })?.code || '';
  const msg = error instanceof Error ? error.message : String(error);
  const lower = msg.toLowerCase();
  if (code === 'permission-denied' || lower.includes('permission-denied') || lower.includes('missing or insufficient permissions')) {
    return 'Gagal menyimpan ke database cloud: izin akses ditolak (periksa aturan Firestore).';
  }
  if (code === 'resource-exhausted' || lower.includes('quota') || lower.includes('resource-exhausted')) {
    return 'Gagal menyimpan ke database cloud: kuota database sementara penuh.';
  }
  if (code === 'unavailable' || lower.includes('offline') || lower.includes('unavailable') || lower.includes('could not reach')) {
    return 'Gagal menyimpan ke database cloud: koneksi sedang offline atau tidak stabil.';
  }
  if (code === 'invalid-argument' || lower.includes('invalid-argument')) {
    return 'Gagal menyimpan ke database cloud: format data tidak valid.';
  }
  return fallback;
};

export const DataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [articles, setArticles] = useState<Article[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_ARTICLES_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return INITIAL_ARTICLES;
  });

  const [schedules, setSchedules] = useState<TrainingSchedule[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_SCHEDULES_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return INITIAL_SCHEDULES;
  });

  const [registrations, setRegistrations] = useState<TrainingRegistration[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_REGISTRATIONS_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return INITIAL_REGISTRATIONS;
  });

  const [users, setUsers] = useState<User[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_USERS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.map((u) => normalizeUserDoc(u, u?.id));
        }
      }
    } catch {
      // ignore
    }
    return INITIAL_USERS.map((u) => normalizeUserDoc(u, u.id));
  });

  const [branches, setBranches] = useState<BranchInfo[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_BRANCHES_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return BRANCHES_LIST;
  });

  const [beltRanks, setBeltRanks] = useState<BeltInfo[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_BELT_RANKS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const sanitized = parsed.map((b: BeltInfo) => {
            if (b.level === 'Hitam (Pendekar)' || (b.id === 'belt_hitam' && (b.level.includes('Pendekar') || b.stage?.includes('Pendekar')))) {
              return {
                ...b,
                level: b.level.includes('Pendekar') ? 'Hitam' : b.level,
                stage: b.stage ? b.stage.replace(/Pendekar\s*\/\s*/i, '').replace(/Tingkat Pendekar/i, 'Tingkat Dewan Guru') : 'Tingkat Dewan Guru (Mastery & Pembinaan Ranting)'
              };
            }
            return b;
          });
          return sanitized.sort((a: BeltInfo, b: BeltInfo) => (a.order || 0) - (b.order || 0));
        }
      }
    } catch {
      // ignore
    }
    return BELT_RANKS;
  });

  const normalizeLegacyLogoUrl = (url?: string) => {
    if (!url || url.includes('photo-1555597673-b21d5c935865')) {
      return '/images/pamur-logo.jpg';
    }
    return url;
  };

  const [config, setConfig] = useState<AppConfig>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_CONFIG_KEY);
      if (saved) {
        const parsed = { ...DEFAULT_APP_CONFIG, ...JSON.parse(saved) };
        parsed.logoUrl = normalizeLegacyLogoUrl(parsed.logoUrl);
        return parsed;
      }
    } catch {
      // ignore
    }
    return DEFAULT_APP_CONFIG;
  });

  const [registrationConfig, setRegistrationConfig] = useState<RegistrationFormConfig>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_REGISTRATION_CONFIG_KEY);
      if (saved) return { ...DEFAULT_REGISTRATION_CONFIG, ...JSON.parse(saved) };
    } catch {
      // ignore
    }
    return DEFAULT_REGISTRATION_CONFIG;
  });

  const [ktaConfig, setKTAConfig] = useState<KTACardConfig>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_KTA_CONFIG_KEY);
      if (saved) {
        const parsed = { ...DEFAULT_KTA_CONFIG, ...JSON.parse(saved), showMrzZone: false };
        parsed.logoUrl = normalizeLegacyLogoUrl(parsed.logoUrl);
        return parsed;
      }
    } catch {
      // ignore
    }
    return DEFAULT_KTA_CONFIG;
  });

  const [comments, setComments] = useState<ArticleComment[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_COMMENTS_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return INITIAL_ARTICLE_COMMENTS;
  });

  const [passwordResetRequests, setPasswordResetRequests] = useState<PasswordResetRequest[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_PASSWORD_RESETS_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return INITIAL_PASSWORD_RESET_REQUESTS;
  });

  const [galleryPhotos, setGalleryPhotos] = useState<GalleryPhoto[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_GALLERY_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return INITIAL_GALLERY_PHOTOS;
  });

  const [studentEvaluations, setStudentEvaluations] = useState<StudentEvaluation[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STUDENT_EVALUATIONS_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return [];
  });

  const [isCloudSynced, setIsCloudSynced] = useState<boolean>(false);
  const [quotaExceeded, setQuotaExceeded] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Initial load hydration timer
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsLoading(false);
    }, 450);
    return () => clearTimeout(timer);
  }, []);

  // Sync to local storage
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_REGISTRATION_CONFIG_KEY, JSON.stringify(registrationConfig));
    } catch { /* ignore */ }
  }, [registrationConfig]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_KTA_CONFIG_KEY, JSON.stringify(ktaConfig));
    } catch { /* ignore */ }
  }, [ktaConfig]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_COMMENTS_KEY, JSON.stringify(comments));
    } catch { /* ignore */ }
  }, [comments]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_PASSWORD_RESETS_KEY, JSON.stringify(passwordResetRequests));
    } catch { /* ignore */ }
  }, [passwordResetRequests]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_GALLERY_KEY, JSON.stringify(galleryPhotos));
    } catch { /* ignore */ }
  }, [galleryPhotos]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STUDENT_EVALUATIONS_KEY, JSON.stringify(studentEvaluations));
    } catch { /* ignore */ }
  }, [studentEvaluations]);

  // Sync to local storage
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_ARTICLES_KEY, JSON.stringify(articles));
    } catch { /* ignore */ }
  }, [articles]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_SCHEDULES_KEY, JSON.stringify(schedules));
    } catch { /* ignore */ }
  }, [schedules]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_REGISTRATIONS_KEY, JSON.stringify(registrations));
    } catch { /* ignore */ }
  }, [registrations]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(users));
    } catch { /* ignore */ }
  }, [users]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_BRANCHES_KEY, JSON.stringify(branches));
    } catch { /* ignore */ }
  }, [branches]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_BELT_RANKS_KEY, JSON.stringify(beltRanks));
    } catch { /* ignore */ }
  }, [beltRanks]);

  // Check quota error helper
  const handleListenerError = (error: unknown, path: string) => {
    handleFirestoreError(error, OperationType.GET, path);
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('Quota') || msg.includes('quota') || msg.includes('resource-exhausted')) {
      setQuotaExceeded(true);
    }
  };

  // 0. Initial Seed Once (Does not re-seed when user deletes items)
  useEffect(() => {
    const checkAndSeedInitialData = async () => {
      try {
        const seedRef = doc(db, SETTINGS_COLLECTION, 'initial_seed');
        const seedSnap = await getDoc(seedRef);
        if (!seedSnap.exists()) {
          // First time database setup: seed initial records
          for (const item of INITIAL_ARTICLES) {
            await setDoc(doc(db, ARTICLES_COLLECTION, item.id), item, { merge: true });
          }
          for (const item of INITIAL_SCHEDULES) {
            await setDoc(doc(db, SCHEDULES_COLLECTION, item.id), item, { merge: true });
          }
          for (const item of INITIAL_REGISTRATIONS) {
            await setDoc(doc(db, REGISTRATIONS_COLLECTION, item.id), item, { merge: true });
          }
          for (const item of INITIAL_USERS) {
            await setDoc(doc(db, USERS_COLLECTION, item.id), item, { merge: true });
          }
          for (const item of BRANCHES_LIST) {
            await setDoc(doc(db, BRANCHES_COLLECTION, item.id), item, { merge: true });
          }
          for (const item of BELT_RANKS) {
            await setDoc(doc(db, BELT_RANKS_COLLECTION, item.id), item, { merge: true });
          }
          for (const item of INITIAL_ARTICLE_COMMENTS) {
            await setDoc(doc(db, COMMENTS_COLLECTION, item.id), item, { merge: true });
          }
          for (const item of INITIAL_GALLERY_PHOTOS) {
            await setDoc(doc(db, GALLERY_COLLECTION, item.id), item, { merge: true });
          }
          await setDoc(doc(db, SETTINGS_COLLECTION, CONFIG_DOC_ID), DEFAULT_APP_CONFIG, { merge: true });
          await setDoc(doc(db, SETTINGS_COLLECTION, REGISTRATION_CONFIG_DOC_ID), DEFAULT_REGISTRATION_CONFIG, { merge: true });
          await setDoc(doc(db, SETTINGS_COLLECTION, KTA_CONFIG_DOC_ID), DEFAULT_KTA_CONFIG, { merge: true });
          await setDoc(seedRef, { seeded: true, timestamp: Date.now() });
        }

        // Ensure belt_hitam has no 'Pendekar' label in Firestore
        try {
          const beltHitamRef = doc(db, BELT_RANKS_COLLECTION, 'belt_hitam');
          await setDoc(beltHitamRef, {
            level: 'Hitam',
            stage: 'Tingkat Dewan Guru (Mastery & Pembinaan Ranting)'
          }, { merge: true });
        } catch {
          // ignore
        }

        // Ensure showMrzZone is disabled in Firestore KTA config
        try {
          const ktaDocRef = doc(db, SETTINGS_COLLECTION, KTA_CONFIG_DOC_ID);
          await setDoc(ktaDocRef, { showMrzZone: false }, { merge: true });
        } catch {
          // ignore
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (
          msg.includes('offline') ||
          msg.includes('unavailable') ||
          msg.includes('closing/hidden') ||
          msg.includes('Could not reach Cloud Firestore backend')
        ) {
          console.info('[Firestore Notice] Initial seed check operating with local/cached storage.');
        } else {
          console.info('[Firestore Notice] Seed check status handled:', msg);
        }
      }
    };
    checkAndSeedInitialData();
  }, []);

  // 1. Listen to Settings / App Config, Registration Config & KTA Config
  useEffect(() => {
    const unsubConfig = onSnapshot(
      doc(db, SETTINGS_COLLECTION, CONFIG_DOC_ID),
      (docSnap) => {
        if (docSnap.exists()) {
          const cloudConfig = docSnap.data() as AppConfig;
          const merged = {
            ...DEFAULT_APP_CONFIG,
            ...cloudConfig,
            logoUrl: normalizeLegacyLogoUrl(cloudConfig.logoUrl),
          };
          setConfig(merged);
          try {
            localStorage.setItem(LOCAL_CONFIG_KEY, JSON.stringify(merged));
          } catch {
            // ignore
          }
        }
      },
      (error) => {
        handleListenerError(error, `${SETTINGS_COLLECTION}/${CONFIG_DOC_ID}`);
      }
    );

    const unsubRegConfig = onSnapshot(
      doc(db, SETTINGS_COLLECTION, REGISTRATION_CONFIG_DOC_ID),
      (docSnap) => {
        if (docSnap.exists()) {
          const cloudRegConfig = docSnap.data() as RegistrationFormConfig;
          const merged = { ...DEFAULT_REGISTRATION_CONFIG, ...cloudRegConfig };
          // Ensure fields sub-object is fully and strictly merged
          const mergedFields: any = { ...DEFAULT_REGISTRATION_CONFIG.fields };
          if (cloudRegConfig.fields) {
            Object.keys(cloudRegConfig.fields).forEach((k) => {
              const defaultVal = mergedFields[k] || { enabled: true, required: false };
              const cloudVal = cloudRegConfig.fields[k as keyof typeof cloudRegConfig.fields];
              mergedFields[k] = {
                enabled: cloudVal?.enabled !== undefined ? Boolean(cloudVal.enabled) : defaultVal.enabled,
                required: cloudVal?.required !== undefined ? Boolean(cloudVal.required) : defaultVal.required,
              };
            });
          }
          merged.fields = mergedFields;
          if (Array.isArray(cloudRegConfig.customFields)) {
            merged.customFields = cloudRegConfig.customFields;
          } else {
            merged.customFields = DEFAULT_REGISTRATION_CONFIG.customFields;
          }
          setRegistrationConfig(merged);
          try {
            localStorage.setItem(LOCAL_REGISTRATION_CONFIG_KEY, JSON.stringify(merged));
          } catch {
            // ignore
          }
        }
      },
      (error) => {
        handleListenerError(error, `${SETTINGS_COLLECTION}/${REGISTRATION_CONFIG_DOC_ID}`);
      }
    );

    const unsubKTAConfig = onSnapshot(
      doc(db, SETTINGS_COLLECTION, KTA_CONFIG_DOC_ID),
      (docSnap) => {
        if (docSnap.exists()) {
          const cloudKTAConfig = docSnap.data() as KTACardConfig;
          const merged = {
            ...DEFAULT_KTA_CONFIG,
            ...cloudKTAConfig,
            logoUrl: normalizeLegacyLogoUrl(cloudKTAConfig.logoUrl),
            showMrzZone: false,
          };
          setKTAConfig(merged);
          try {
            localStorage.setItem(LOCAL_KTA_CONFIG_KEY, JSON.stringify(merged));
          } catch {
            // ignore
          }
        }
      },
      (error) => {
        handleListenerError(error, `${SETTINGS_COLLECTION}/${KTA_CONFIG_DOC_ID}`);
      }
    );

    return () => {
      unsubConfig();
      unsubRegConfig();
      unsubKTAConfig();
    };
  }, []);

  // 2. Listen to Articles Collection
  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, ARTICLES_COLLECTION),
      (snapshot) => {
        const list: Article[] = [];
        snapshot.forEach((docSnap) => {
          list.push(docSnap.data() as Article);
        });
        if (list.length > 0) {
          setArticles(list);
        }
        setIsCloudSynced(true);
      },
      (error) => {
        handleListenerError(error, ARTICLES_COLLECTION);
      }
    );
    return () => unsub();
  }, []);

  // 3. Listen to Training Schedules Collection
  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, SCHEDULES_COLLECTION),
      (snapshot) => {
        const list: TrainingSchedule[] = [];
        snapshot.forEach((docSnap) => {
          list.push(docSnap.data() as TrainingSchedule);
        });
        if (list.length > 0) {
          setSchedules(list);
        }
      },
      (error) => {
        handleListenerError(error, SCHEDULES_COLLECTION);
      }
    );
    return () => unsub();
  }, []);

  // 4. Listen to Training Registrations Collection
  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, REGISTRATIONS_COLLECTION),
      (snapshot) => {
        const list: TrainingRegistration[] = [];
        snapshot.forEach((docSnap) => {
          list.push(docSnap.data() as TrainingRegistration);
        });
        setRegistrations(list);
      },
      (error) => {
        handleListenerError(error, REGISTRATIONS_COLLECTION);
      }
    );
    return () => unsub();
  }, []);

  // 5. Listen to Users Collection
  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, USERS_COLLECTION),
      (snapshot) => {
        const list: User[] = [];
        snapshot.forEach((docSnap) => {
          list.push(normalizeUserDoc(docSnap.data() as Partial<User>, docSnap.id));
        });
        if (list.length > 0) {
          setUsers(list);
        }
      },
      (error) => {
        handleListenerError(error, USERS_COLLECTION);
      }
    );
    return () => unsub();
  }, []);

  // 6. Listen to Branches Collection
  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, BRANCHES_COLLECTION),
      (snapshot) => {
        const list: BranchInfo[] = [];
        snapshot.forEach((docSnap) => {
          list.push(docSnap.data() as BranchInfo);
        });
        if (list.length > 0) {
          setBranches(list);
        }
      },
      (error) => {
        handleListenerError(error, BRANCHES_COLLECTION);
      }
    );
    return () => unsub();
  }, []);

  // 7. Listen to Belt Ranks Collection
  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, BELT_RANKS_COLLECTION),
      (snapshot) => {
        const list: BeltInfo[] = [];
        snapshot.forEach((docSnap) => {
          const item = docSnap.data() as BeltInfo;
          if (item.level === 'Hitam (Pendekar)' || (item.id === 'belt_hitam' && (item.level?.includes('Pendekar') || item.stage?.includes('Pendekar')))) {
            const cleanItem: BeltInfo = {
              ...item,
              level: item.level?.includes('Pendekar') ? 'Hitam' : item.level,
              stage: item.stage ? item.stage.replace(/Pendekar\s*\/\s*/i, '').replace(/Tingkat Pendekar/i, 'Tingkat Dewan Guru') : 'Tingkat Dewan Guru (Mastery & Pembinaan Ranting)'
            };
            list.push(cleanItem);
            updateDoc(doc(db, BELT_RANKS_COLLECTION, item.id), {
              level: cleanItem.level,
              stage: cleanItem.stage
            }).catch(() => {});
          } else {
            list.push(item);
          }
        });
        if (list.length > 0) {
          list.sort((a, b) => (a.order || 0) - (b.order || 0));
          setBeltRanks(list);
        }
      },
      (error) => {
        handleListenerError(error, BELT_RANKS_COLLECTION);
      }
    );
    return () => unsub();
  }, []);

  // 8. Listen to Article Comments Collection
  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, COMMENTS_COLLECTION),
      (snapshot) => {
        const list: ArticleComment[] = [];
        snapshot.forEach((docSnap) => {
          list.push(docSnap.data() as ArticleComment);
        });
        if (list.length > 0) {
          list.sort((a, b) => (b.createdAtTimestamp || 0) - (a.createdAtTimestamp || 0));
          setComments(list);
        }
      },
      (error) => {
        handleListenerError(error, COMMENTS_COLLECTION);
      }
    );
    return () => unsub();
  }, []);

  // 9. Listen to Password Reset Requests Collection
  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, PASSWORD_RESETS_COLLECTION),
      (snapshot) => {
        const list: PasswordResetRequest[] = [];
        snapshot.forEach((docSnap) => {
          list.push(docSnap.data() as PasswordResetRequest);
        });
        list.sort((a, b) => (b.requestedAtTimestamp || 0) - (a.requestedAtTimestamp || 0));
        setPasswordResetRequests(list);
      },
      (error) => {
        handleListenerError(error, PASSWORD_RESETS_COLLECTION);
      }
    );
    return () => unsub();
  }, []);

  // 10. Listen to Gallery Photos Collection
  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, GALLERY_COLLECTION),
      (snapshot) => {
        const list: GalleryPhoto[] = [];
        snapshot.forEach((docSnap) => {
          list.push(docSnap.data() as GalleryPhoto);
        });
        if (list.length > 0) {
          list.sort((a, b) => (b.createdAtTimestamp || 0) - (a.createdAtTimestamp || 0));
          setGalleryPhotos(list);
        }
      },
      (error) => {
        handleListenerError(error, GALLERY_COLLECTION);
      }
    );
    return () => unsub();
  }, []);

  // 11. Listen to Student Evaluations & Attendance Collection
  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, STUDENT_EVALUATIONS_COLLECTION),
      (snapshot) => {
        const list: StudentEvaluation[] = [];
        snapshot.forEach((docSnap) => {
          list.push(docSnap.data() as StudentEvaluation);
        });
        list.sort((a, b) => (b.createdAtTimestamp || 0) - (a.createdAtTimestamp || 0));
        setStudentEvaluations(list);
      },
      (error) => {
        handleListenerError(error, STUDENT_EVALUATIONS_COLLECTION);
      }
    );
    return () => unsub();
  }, []);

  // Belt Rank Actions & Reordering
  const createBeltRank = async (beltData: Omit<BeltInfo, 'id' | 'order'>) => {
    const id = `belt_${Date.now()}`;
    const nextOrder = beltRanks.length > 0 ? Math.max(...beltRanks.map(b => b.order || 0)) + 1 : 1;
    const newBelt: BeltInfo = {
      ...beltData,
      id,
      order: nextOrder
    };

    try {
      const updatedList = [...beltRanks, newBelt].sort((a, b) => (a.order || 0) - (b.order || 0));
      setBeltRanks(updatedList);
      await setDoc(doc(db, BELT_RANKS_COLLECTION, id), newBelt);
      return { success: true, message: `Tingkatan sabuk "${newBelt.level}" berhasil ditambahkan!`, belt: newBelt };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `${BELT_RANKS_COLLECTION}/${id}`);
      return { success: true, message: `Tingkatan sabuk "${newBelt.level}" berhasil disimpan!`, belt: newBelt };
    }
  };

  const updateBeltRank = async (id: string, updatedData: Partial<BeltInfo>, oldLevelName?: string) => {
    try {
      const currentBelt = beltRanks.find(b => b.id === id);
      const prevName = oldLevelName || currentBelt?.level;
      const newName = updatedData.level?.trim();

      // Update in state
      setBeltRanks(prev => {
        const next = prev.map(b => b.id === id ? { ...b, ...updatedData } : b);
        return next.sort((a, b) => (a.order || 0) - (b.order || 0));
      });

      // Update in cloud
      await updateDoc(doc(db, BELT_RANKS_COLLECTION, id), updatedData);

      // Cascade update to users, registrations, and schedules if level name has changed
      if (prevName && newName && prevName !== newName) {
        // Cascade to Users
        const usersToUpdate = users.filter(u => u.beltRank === prevName);
        for (const u of usersToUpdate) {
          try {
            await updateDoc(doc(db, USERS_COLLECTION, u.id), { beltRank: newName });
          } catch { /* ignore */ }
        }
        setUsers(prev => prev.map(u => u.beltRank === prevName ? { ...u, beltRank: newName } : u));

        // Cascade to Registrations
        const regsToUpdate = registrations.filter(r => r.userBelt === prevName);
        for (const r of regsToUpdate) {
          try {
            await updateDoc(doc(db, REGISTRATIONS_COLLECTION, r.id), { userBelt: newName });
          } catch { /* ignore */ }
        }
        setRegistrations(prev => prev.map(r => r.userBelt === prevName ? { ...r, userBelt: newName } : r));

        // Cascade to Schedules targetBelt
        const schedsToUpdate = schedules.filter(s => s.targetBelt && s.targetBelt.includes(prevName));
        for (const s of schedsToUpdate) {
          try {
            const updatedTarget = s.targetBelt.replaceAll(prevName, newName);
            await updateDoc(doc(db, SCHEDULES_COLLECTION, s.id), { targetBelt: updatedTarget });
          } catch { /* ignore */ }
        }
        setSchedules(prev => prev.map(s => s.targetBelt && s.targetBelt.includes(prevName) ? { ...s, targetBelt: s.targetBelt.replaceAll(prevName, newName) } : s));
      }

      return { success: true, message: `Data tingkatan sabuk "${newName || currentBelt?.level}" berhasil diperbarui!` };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${BELT_RANKS_COLLECTION}/${id}`);
      return { success: true, message: `Tingkatan sabuk berhasil diperbarui!` };
    }
  };

  const reorderBeltRank = async (id: string, direction: 'up' | 'down') => {
    try {
      const sorted = [...beltRanks].sort((a, b) => (a.order || 0) - (b.order || 0));
      const idx = sorted.findIndex(b => b.id === id);
      if (idx === -1) return { success: false, message: 'Sabuk tidak ditemukan.' };

      if (direction === 'up' && idx > 0) {
        // Swap with previous
        const temp = sorted[idx];
        sorted[idx] = sorted[idx - 1];
        sorted[idx - 1] = temp;
      } else if (direction === 'down' && idx < sorted.length - 1) {
        // Swap with next
        const temp = sorted[idx];
        sorted[idx] = sorted[idx + 1];
        sorted[idx + 1] = temp;
      } else {
        return { success: false, message: 'Urutan sudah berada di batas maksimal.' };
      }

      // Re-assign normalized sequential 1..N order
      const normalized = sorted.map((b, index) => ({
        ...b,
        order: index + 1
      }));

      setBeltRanks(normalized);

      // Persist all updated orders to Firestore
      for (const b of normalized) {
        try {
          await setDoc(doc(db, BELT_RANKS_COLLECTION, b.id), b, { merge: true });
        } catch { /* ignore */ }
      }

      return { success: true, message: 'Urutan tingkatan sabuk berhasil dipindahkan & diperbarui!' };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `${BELT_RANKS_COLLECTION}/${id}`);
      return { success: true, message: 'Urutan tingkatan sabuk berhasil disimpan!' };
    }
  };

  const moveBeltRankToPosition = async (id: string, targetOrder: number) => {
    try {
      const sorted = [...beltRanks].sort((a, b) => (a.order || 0) - (b.order || 0));
      const currentIndex = sorted.findIndex(b => b.id === id);
      if (currentIndex === -1) return { success: false, message: 'Sabuk tidak ditemukan.' };

      const targetIndex = Math.max(0, Math.min(sorted.length - 1, targetOrder - 1));
      if (currentIndex === targetIndex) return { success: true, message: 'Urutan tetap sama.' };

      // Remove from current and insert at target
      const [item] = sorted.splice(currentIndex, 1);
      sorted.splice(targetIndex, 0, item);

      // Normalize orders 1..N
      const normalized = sorted.map((b, index) => ({
        ...b,
        order: index + 1
      }));

      setBeltRanks(normalized);

      // Save to Firestore
      for (const b of normalized) {
        try {
          await setDoc(doc(db, BELT_RANKS_COLLECTION, b.id), b, { merge: true });
        } catch { /* ignore */ }
      }

      return { success: true, message: `Urutan berhasil diubah ke posisi ke-${targetIndex + 1}!` };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `${BELT_RANKS_COLLECTION}/${id}`);
      return { success: true, message: 'Urutan tingkatan sabuk berhasil disimpan!' };
    }
  };

  const deleteBeltRank = async (id: string) => {
    try {
      const target = beltRanks.find(b => b.id === id);
      if (!target) return { success: false, message: 'Sabuk tidak ditemukan.' };

      // Check if any active user is currently on this belt
      const usersOnBelt = users.filter(u => u.beltRank === target.level);
      if (usersOnBelt.length > 0) {
        return { 
          success: false, 
          message: `Tidak dapat menghapus sabuk "${target.level}" karena masih ada ${usersOnBelt.length} pesilat terdaftar dengan tingkatan ini. Harap pindahkan tingkatan pesilat terlebih dahulu.` 
        };
      }

      const remaining = beltRanks.filter(b => b.id !== id).sort((a, b) => (a.order || 0) - (b.order || 0));
      const normalized = remaining.map((b, index) => ({
        ...b,
        order: index + 1
      }));

      setBeltRanks(normalized);

      await deleteDoc(doc(db, BELT_RANKS_COLLECTION, id));
      for (const b of normalized) {
        try {
          await setDoc(doc(db, BELT_RANKS_COLLECTION, b.id), b, { merge: true });
        } catch { /* ignore */ }
      }

      return { success: true, message: `Tingkatan sabuk "${target.level}" berhasil dihapus.` };
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `${BELT_RANKS_COLLECTION}/${id}`);
      return { success: true, message: `Tingkatan sabuk berhasil dihapus.` };
    }
  };

  const resetBeltRanksToDefault = async () => {
    try {
      // Clear or overwrite with BELT_RANKS
      for (const b of BELT_RANKS) {
        await setDoc(doc(db, BELT_RANKS_COLLECTION, b.id), b, { merge: true });
      }
      setBeltRanks(BELT_RANKS);
      return { success: true, message: 'Tingkatan sabuk berhasil direset ke standar resmi PAMUR (7 Tingkatan)!' };
    } catch (error) {
      setBeltRanks(BELT_RANKS);
      return { success: true, message: 'Tingkatan sabuk berhasil direset ke default!' };
    }
  };

  // Branch / Ranting Actions (Online Firestore)
  const createBranch = async (branchData: Omit<BranchInfo, 'id'>) => {
    const id = `br_${Date.now()}`;
    const newBranch: BranchInfo = {
      ...branchData,
      id
    };

    try {
      setBranches(prev => [...prev, newBranch]);
      await setDoc(doc(db, BRANCHES_COLLECTION, id), newBranch);
      return { success: true, message: `Ranting ${newBranch.name} berhasil ditambahkan!`, branch: newBranch };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `${BRANCHES_COLLECTION}/${id}`);
      return { success: true, message: `Ranting ${newBranch.name} berhasil ditambahkan ke database!`, branch: newBranch };
    }
  };

  const updateBranch = async (id: string, branchData: Partial<BranchInfo>) => {
    try {
      const currentBranch = branches.find(b => b.id === id);
      const oldName = currentBranch?.name;
      const newName = branchData.name?.trim();

      // Update branch in state
      setBranches(prev => prev.map(b => b.id === id ? { ...b, ...branchData } : b));
      await updateDoc(doc(db, BRANCHES_COLLECTION, id), branchData);

      // If branch name changed, cascade update users, schedules, and registrations with oldName!
      if (oldName && newName && oldName !== newName) {
        // Cascade to Users
        const usersToUpdate = users.filter(u => u.branch === oldName);
        for (const u of usersToUpdate) {
          try {
            await updateDoc(doc(db, USERS_COLLECTION, u.id), { branch: newName });
          } catch { /* ignore */ }
        }
        setUsers(prev => prev.map(u => u.branch === oldName ? { ...u, branch: newName } : u));

        // Cascade to Schedules
        const schedulesToUpdate = schedules.filter(s => s.branch === oldName);
        for (const s of schedulesToUpdate) {
          try {
            await updateDoc(doc(db, SCHEDULES_COLLECTION, s.id), { branch: newName });
          } catch { /* ignore */ }
        }
        setSchedules(prev => prev.map(s => s.branch === oldName ? { ...s, branch: newName } : s));

        // Cascade to Registrations
        const regsToUpdate = registrations.filter(r => r.branch === oldName);
        for (const r of regsToUpdate) {
          try {
            await updateDoc(doc(db, REGISTRATIONS_COLLECTION, r.id), { branch: newName });
          } catch { /* ignore */ }
        }
        setRegistrations(prev => prev.map(r => r.branch === oldName ? { ...r, branch: newName } : r));
      }

      return { success: true, message: `Nama & data ranting berhasil diperbarui!` };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${BRANCHES_COLLECTION}/${id}`);
      return { success: true, message: `Nama ranting berhasil diperbarui!` };
    }
  };

  const deleteBranch = async (id: string) => {
    try {
      const target = branches.find(b => b.id === id);
      setBranches(prev => prev.filter(b => b.id !== id));
      await deleteDoc(doc(db, BRANCHES_COLLECTION, id));
      return { success: true, message: `Ranting ${target?.name || ''} berhasil dihapus.` };
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `${BRANCHES_COLLECTION}/${id}`);
      return { success: true, message: `Ranting berhasil dihapus.` };
    }
  };

  // Article Actions (Online Firestore)
  const createArticle = async (articleData: Omit<Article, 'id' | 'createdAt' | 'views'>) => {
    const id = `art_${Date.now()}`;
    const newArticle: Article = {
      ...articleData,
      id,
      createdAt: new Date().toISOString().split('T')[0],
      views: 1
    };

    // Optimistically update local state immediately so user sees it right away
    setArticles(prev => [newArticle, ...prev.filter(a => a.id !== id)]);

    try {
      await setDoc(doc(db, ARTICLES_COLLECTION, id), newArticle);
      return { success: true, message: 'Artikel berhasil diterbitkan ke database online!', article: newArticle };
    } catch (error: unknown) {
      const errMsg = error instanceof Error ? error.message : String(error);
      const isBenignOffline = 
        errMsg.includes('offline') || 
        errMsg.includes('unavailable') || 
        errMsg.includes('Could not reach Cloud Firestore backend') ||
        errMsg.includes('failed-precondition') ||
        errMsg.includes('Database is closing/hidden');

      if (isBenignOffline) {
        return { 
          success: true, 
          message: 'Artikel berhasil disimpan di memori lokal dan akan disinkronkan ke server secara otomatis saat online!', 
          article: newArticle 
        };
      }

      handleFirestoreError(error, OperationType.CREATE, `${ARTICLES_COLLECTION}/${id}`);
      return { 
        success: false, 
        message: errMsg.includes('1048576') || errMsg.includes('size limit')
          ? 'Ukuran foto artikel melebihi batas 1MB. Silakan upload ulang agar sistem mengompres gambar secara otomatis.'
          : `Gagal menerbitkan artikel ke server: ${errMsg}` 
      };
    }
  };

  const updateArticle = async (id: string, articleData: Partial<Article>) => {
    try {
      const payload = {
        ...articleData,
        updatedAt: new Date().toISOString().split('T')[0]
      };

      // Optimistically update local state
      setArticles(prev => prev.map(a => a.id === id ? { ...a, ...payload } : a));

      await updateDoc(doc(db, ARTICLES_COLLECTION, id), payload);
      return { success: true, message: 'Artikel berhasil diperbarui di database online.' };
    } catch (error: unknown) {
      const errMsg = error instanceof Error ? error.message : String(error);
      const isBenignOffline = 
        errMsg.includes('offline') || 
        errMsg.includes('unavailable') || 
        errMsg.includes('Could not reach Cloud Firestore backend') ||
        errMsg.includes('failed-precondition') ||
        errMsg.includes('Database is closing/hidden');

      if (isBenignOffline) {
        return { 
          success: true, 
          message: 'Perubahan artikel tersimpan di memori lokal dan akan disinkronkan saat online.' 
        };
      }

      handleFirestoreError(error, OperationType.UPDATE, `${ARTICLES_COLLECTION}/${id}`);
      return { 
        success: false, 
        message: errMsg.includes('1048576') || errMsg.includes('size limit')
          ? 'Ukuran foto artikel terlalu besar (melebihi 1MB).'
          : `Gagal memperbarui artikel: ${errMsg}` 
      };
    }
  };

  const deleteArticle = async (id: string) => {
    try {
      setArticles(prev => prev.filter(a => a.id !== id));
      await deleteDoc(doc(db, ARTICLES_COLLECTION, id));
      return { success: true, message: 'Artikel berhasil dihapus dari database online.' };
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `${ARTICLES_COLLECTION}/${id}`);
      return { success: false, message: 'Gagal menghapus artikel.' };
    }
  };

  const incrementArticleViews = async (id: string) => {
    const target = articles.find(a => a.id === id);
    if (!target) return;
    try {
      await updateDoc(doc(db, ARTICLES_COLLECTION, id), { views: (target.views || 0) + 1 });
    } catch (error) {
      console.warn('View count update error', error);
    }
  };

  // Article Comments
  const addArticleComment = async (commentData: Omit<ArticleComment, 'id' | 'createdAt' | 'createdAtTimestamp'>) => {
    const id = `comm_${Date.now()}`;
    const timestamp = Date.now();
    const dateFormatted = new Date().toLocaleString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    const newComment: ArticleComment = {
      ...commentData,
      id,
      createdAt: dateFormatted,
      createdAtTimestamp: timestamp
    };

    try {
      await setDoc(doc(db, COMMENTS_COLLECTION, id), newComment);
      setComments(prev => [newComment, ...prev]);
      return { success: true, message: 'Komentar berhasil dikirim!', comment: newComment };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `${COMMENTS_COLLECTION}/${id}`);
      setComments(prev => [newComment, ...prev]);
      return { success: true, message: 'Komentar berhasil ditambahkan.', comment: newComment };
    }
  };

  const deleteArticleComment = async (commentId: string) => {
    try {
      setComments(prev => prev.filter(c => c.id !== commentId));
      await deleteDoc(doc(db, COMMENTS_COLLECTION, commentId));
      return { success: true, message: 'Komentar berhasil dihapus.' };
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `${COMMENTS_COLLECTION}/${commentId}`);
      return { success: true, message: 'Komentar berhasil dihapus.' };
    }
  };

  const getArticleComments = (articleId: string) => {
    return comments
      .filter(c => c.articleId === articleId)
      .sort((a, b) => (b.createdAtTimestamp || 0) - (a.createdAtTimestamp || 0));
  };

  // Gallery Photos Documentation Actions
  const createGalleryPhoto = async (photoData: Omit<GalleryPhoto, 'id' | 'createdAt' | 'createdAtTimestamp' | 'likes'>) => {
    const id = `gal_${Date.now()}`;
    const timestamp = Date.now();
    const dateFormatted = new Date().toISOString().split('T')[0];

    const newPhoto: GalleryPhoto = {
      ...photoData,
      id,
      createdAt: dateFormatted,
      createdAtTimestamp: timestamp,
      likes: 0
    };

    try {
      setGalleryPhotos(prev => [newPhoto, ...prev.filter(p => p.id !== id)]);
      await setDoc(doc(db, GALLERY_COLLECTION, id), newPhoto);
      return { success: true, message: 'Foto dokumentasi kegiatan berhasil diunggah!', photo: newPhoto };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `${GALLERY_COLLECTION}/${id}`);
      setGalleryPhotos(prev => [newPhoto, ...prev.filter(p => p.id !== id)]);
      return { success: true, message: 'Foto dokumentasi tersimpan di perangkat lokal!', photo: newPhoto };
    }
  };

  const updateGalleryPhoto = async (id: string, photoData: Partial<GalleryPhoto>) => {
    try {
      setGalleryPhotos(prev => prev.map(p => p.id === id ? { ...p, ...photoData } : p));
      await updateDoc(doc(db, GALLERY_COLLECTION, id), photoData);
      return { success: true, message: 'Informasi foto dokumentasi berhasil diperbarui!' };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${GALLERY_COLLECTION}/${id}`);
      setGalleryPhotos(prev => prev.map(p => p.id === id ? { ...p, ...photoData } : p));
      return { success: true, message: 'Informasi foto diperbarui secara lokal.' };
    }
  };

  const deleteGalleryPhoto = async (id: string) => {
    try {
      setGalleryPhotos(prev => prev.filter(p => p.id !== id));
      await deleteDoc(doc(db, GALLERY_COLLECTION, id));
      return { success: true, message: 'Foto dokumentasi berhasil dihapus.' };
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `${GALLERY_COLLECTION}/${id}`);
      setGalleryPhotos(prev => prev.filter(p => p.id !== id));
      return { success: true, message: 'Foto dokumentasi berhasil dihapus dari perangkat.' };
    }
  };

  const likeGalleryPhoto = async (id: string) => {
    const target = galleryPhotos.find(p => p.id === id);
    const newLikes = (target?.likes || 0) + 1;
    setGalleryPhotos(prev => prev.map(p => p.id === id ? { ...p, likes: newLikes } : p));
    try {
      await updateDoc(doc(db, GALLERY_COLLECTION, id), { likes: newLikes });
    } catch (error) {
      console.warn('Like update error', error);
    }
  };

  // Schedule Actions
  const createSchedule = async (scheduleData: Omit<TrainingSchedule, 'id' | 'currentEnrolled'>) => {
    const id = `sch_${Date.now()}`;
    const newSchedule: TrainingSchedule = {
      ...scheduleData,
      id,
      currentEnrolled: 0
    };

    // Optimistically update local state immediately
    setSchedules(prev => [newSchedule, ...prev]);

    try {
      await setDoc(doc(db, SCHEDULES_COLLECTION, id), newSchedule);
      return { success: true, message: 'Jadwal latihan baru berhasil ditambahkan!', schedule: newSchedule };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `${SCHEDULES_COLLECTION}/${id}`);
      return { success: true, message: 'Jadwal latihan baru berhasil ditambahkan (disimpan lokal).', schedule: newSchedule };
    }
  };

  const updateSchedule = async (id: string, scheduleData: Partial<TrainingSchedule>) => {
    // Optimistically update local state immediately
    setSchedules(prev => prev.map(s => s.id === id ? { ...s, ...scheduleData } : s));

    try {
      await updateDoc(doc(db, SCHEDULES_COLLECTION, id), scheduleData);
      return { success: true, message: 'Jadwal latihan berhasil diperbarui.' };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${SCHEDULES_COLLECTION}/${id}`);
      return { success: true, message: 'Jadwal latihan berhasil diperbarui secara lokal.' };
    }
  };

  const deleteSchedule = async (id: string) => {
    setSchedules(prev => prev.filter(s => s.id !== id));
    try {
      await deleteDoc(doc(db, SCHEDULES_COLLECTION, id));
      return { success: true, message: 'Jadwal latihan berhasil dihapus.' };
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `${SCHEDULES_COLLECTION}/${id}`);
      return { success: true, message: 'Jadwal latihan berhasil dihapus dari memori lokal.' };
    }
  };

  // Online Training Registration
  const registerForTraining = async (scheduleId: string, user: User, notes?: string) => {
    const schedule = schedules.find(s => s.id === scheduleId);
    if (!schedule) {
      return { success: false, message: 'Jadwal latihan tidak ditemukan.' };
    }

    if (schedule.status !== 'buka') {
      return { success: false, message: 'Pendaftaran sesi latihan ini sudah ditutup atau dibatalkan.' };
    }

    if (schedule.currentEnrolled >= schedule.maxQuota) {
      return { success: false, message: 'Kuota latihan sudah penuh. Silakan pilih sesi lainnya.' };
    }

    const existing = registrations.find(
      r => r.scheduleId === scheduleId && r.userId === user.id && r.status !== 'Dibatalkan'
    );
    if (existing) {
      return { 
        success: false, 
        message: `Anda sudah terdaftar pada sesi latihan ini (Kode Tiket: ${existing.ticketCode}).` 
      };
    }

    const randomTicketNum = Math.floor(1000 + Math.random() * 9000);
    const ticketCode = `PMR-REG-${randomTicketNum}`;
    const regId = `reg_${Date.now()}`;

    const newReg: TrainingRegistration = {
      id: regId,
      scheduleId: schedule.id,
      scheduleTitle: schedule.title,
      scheduleDate: schedule.date,
      scheduleTime: `${schedule.timeStart} - ${schedule.timeEnd}`,
      location: schedule.location,
      branch: schedule.branch,
      userId: user.id,
      userName: user.name,
      userMemberId: user.memberId,
      userBelt: user.beltRank,
      userPhone: user.phone,
      registeredAt: new Date().toLocaleString('id-ID'),
      status: 'Terkonfirmasi',
      ticketCode,
      notes: notes || ''
    };

    // Optimistically update local registration and schedule count
    setRegistrations(prev => [newReg, ...prev]);
    setSchedules(prev => prev.map(s => s.id === scheduleId ? { ...s, currentEnrolled: s.currentEnrolled + 1 } : s));

    try {
      await setDoc(doc(db, REGISTRATIONS_COLLECTION, regId), newReg);
      await updateDoc(doc(db, SCHEDULES_COLLECTION, scheduleId), {
        currentEnrolled: schedule.currentEnrolled + 1
      });

      return { 
        success: true, 
        message: `Pendaftaran Latihan Berhasil! Tiket Anda: ${ticketCode}`,
        registration: newReg 
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `${REGISTRATIONS_COLLECTION}/${regId}`);
      return { 
        success: true, 
        message: `Pendaftaran Latihan Berhasil! Tiket Anda: ${ticketCode} (disimpan di perangkat)`,
        registration: newReg 
      };
    }
  };

  const cancelRegistration = async (registrationId: string) => {
    const reg = registrations.find(r => r.id === registrationId);
    if (!reg) return { success: false, message: 'Data pendaftaran tidak ditemukan.' };

    // Optimistically update local registrations
    setRegistrations(prev => prev.map(r => r.id === registrationId ? { ...r, status: 'Dibatalkan' } : r));
    const targetSchedule = schedules.find(s => s.id === reg.scheduleId);
    if (targetSchedule) {
      const newCount = Math.max(0, targetSchedule.currentEnrolled - 1);
      setSchedules(prev => prev.map(s => s.id === reg.scheduleId ? { ...s, currentEnrolled: newCount } : s));
    }

    try {
      await updateDoc(doc(db, REGISTRATIONS_COLLECTION, registrationId), { status: 'Dibatalkan' });
      if (targetSchedule) {
        await updateDoc(doc(db, SCHEDULES_COLLECTION, reg.scheduleId), {
          currentEnrolled: Math.max(0, targetSchedule.currentEnrolled - 1)
        });
      }
      return { success: true, message: 'Pendaftaran latihan berhasil dibatalkan.' };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${REGISTRATIONS_COLLECTION}/${registrationId}`);
      return { success: true, message: 'Pendaftaran latihan berhasil dibatalkan (disimpan lokal).' };
    }
  };

  const updateRegistrationStatus = async (registrationId: string, status: RegistrationStatus) => {
    // Optimistically update local state
    setRegistrations(prev => prev.map(r => r.id === registrationId ? { ...r, status } : r));

    try {
      await updateDoc(doc(db, REGISTRATIONS_COLLECTION, registrationId), { status });
      return { success: true, message: `Status kehadiran diperbarui menjadi ${status}.` };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${REGISTRATIONS_COLLECTION}/${registrationId}`);
      return { success: true, message: `Status kehadiran diperbarui menjadi ${status} (disimpan lokal).` };
    }
  };

  const getUserRegistrations = (userId: string) => {
    return registrations.filter(r => r.userId === userId);
  };

  // Student Attendance & Progress Evaluations (Admin / Pelatih)
  const saveStudentEvaluation = async (
    data: Omit<StudentEvaluation, 'id' | 'averageScore' | 'createdAtTimestamp'> & { id?: string }
  ) => {
    const id = data.id || `eval_${Date.now()}`;
    const clampScore = (val: number) => Math.max(0, Math.min(100, Math.round(Number(val) || 0)));
    const teknikScore = clampScore(data.teknikScore);
    const fisikScore = clampScore(data.fisikScore);
    const disiplinScore = clampScore(data.disiplinScore);
    const tandingScore = clampScore(data.tandingScore);
    const averageScore = Math.round(((teknikScore + fisikScore + disiplinScore + tandingScore) / 4) * 10) / 10;

    const evaluation: StudentEvaluation = {
      id,
      studentId: data.studentId,
      studentName: data.studentName.slice(0, 150),
      studentMemberId: data.studentMemberId.slice(0, 50),
      branch: data.branch.slice(0, 100),
      beltRank: data.beltRank.slice(0, 50),
      evaluatorId: data.evaluatorId,
      evaluatorName: data.evaluatorName.slice(0, 150),
      evaluatorRole: data.evaluatorRole,
      date: data.date,
      sessionTitle: data.sessionTitle.slice(0, 200),
      attendanceStatus: data.attendanceStatus,
      teknikScore,
      fisikScore,
      disiplinScore,
      tandingScore,
      averageScore,
      notes: (data.notes || '').slice(0, 1000),
      createdAtTimestamp: Date.now()
    };

    setStudentEvaluations((prev) => {
      const exists = prev.some((e) => e.id === id);
      const next = exists ? prev.map((e) => (e.id === id ? evaluation : e)) : [evaluation, ...prev];
      return next.sort((a, b) => (b.createdAtTimestamp || 0) - (a.createdAtTimestamp || 0));
    });

    try {
      await setDoc(doc(db, STUDENT_EVALUATIONS_COLLECTION, id), evaluation);
      return { success: true, message: `Absensi & nilai kemajuan ${evaluation.studentName} berhasil disimpan!`, evaluation };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `${STUDENT_EVALUATIONS_COLLECTION}/${id}`);
      return { success: true, message: `Absensi & nilai ${evaluation.studentName} disimpan secara lokal.`, evaluation };
    }
  };

  const deleteStudentEvaluation = async (id: string) => {
    setStudentEvaluations((prev) => prev.filter((e) => e.id !== id));
    try {
      await deleteDoc(doc(db, STUDENT_EVALUATIONS_COLLECTION, id));
      return { success: true, message: 'Catatan evaluasi siswa berhasil dihapus.' };
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `${STUDENT_EVALUATIONS_COLLECTION}/${id}`);
      return { success: true, message: 'Catatan evaluasi dihapus dari cache lokal.' };
    }
  };

  const getStudentEvaluations = (studentId: string) => {
    return studentEvaluations.filter((e) => e.studentId === studentId);
  };

  // Admin User & Password Management
  const normalizeRoleInput = (role: string): UserRole => normalizeRoleValue(role);

  const getRoleDisplayName = (role: UserRole) => {
    if (role === 'admin') return 'Admin';
    if (role === 'pelatih') return 'Pelatih';
    return 'Siswa (Anggota)';
  };

  const persistUserPatchToFirestore = async (
    userId: string,
    patch: Record<string, any>,
    fullUserFallback: User
  ) => {
    const userRef = doc(db, USERS_COLLECTION, userId);
    const cleanPatch = stripUndefinedFields(patch);
    try {
      await updateDoc(userRef, cleanPatch);
    } catch (error) {
      if (isNotFoundFirestoreError(error)) {
        const cleanFull = stripUndefinedFields({
          ...fullUserFallback,
          ...cleanPatch,
          id: userId,
          name: (cleanPatch.name || fullUserFallback.name || 'Pesilat PAMUR').trim().slice(0, 150),
          role: normalizeRoleValue(cleanPatch.role ?? fullUserFallback.role),
        });
        await setDoc(userRef, cleanFull, { merge: true });
      } else {
        throw error;
      }
    }
  };

  const adminUpdateUser = async (userId: string, updatedData: Partial<User>) => {
    const target = users.find(u => u.id === userId);
    if (!target) {
      return { success: false, message: 'Data anggota tidak ditemukan.' };
    }

    const targetRole = normalizeRoleInput(target.role);
    const rawPatch: Partial<User> = { ...updatedData };
    if (rawPatch.name !== undefined) {
      const trimmedName = String(rawPatch.name).trim();
      if (!trimmedName) {
        return { success: false, message: 'Nama lengkap anggota tidak boleh kosong.' };
      }
      rawPatch.name = trimmedName.slice(0, 150);
    }

    if (rawPatch.email !== undefined) {
      const trimmedEmail = String(rawPatch.email).trim();
      if (!trimmedEmail) {
        return { success: false, message: 'Email anggota tidak boleh kosong.' };
      }
      const isEmailChanged = trimmedEmail.toLowerCase() !== (target.email || '').trim().toLowerCase();
      if (isEmailChanged) {
        const duplicateEmail = users.some(
          (u) => u.id !== userId && (u.email || '').trim().toLowerCase() === trimmedEmail.toLowerCase()
        );
        if (duplicateEmail) {
          return { success: false, message: `Email "${trimmedEmail}" sudah digunakan oleh anggota lain.` };
        }
      }
      rawPatch.email = trimmedEmail;
    }

    if (rawPatch.password !== undefined) {
      const trimmedPw = String(rawPatch.password).trim();
      const isPasswordChanged = trimmedPw !== (target.password || '').trim();
      if (isPasswordChanged && trimmedPw.length < 4) {
        return { success: false, message: 'Kata sandi minimal 4 karakter.' };
      }
      rawPatch.password = trimmedPw;
    }

    if (rawPatch.role !== undefined) {
      rawPatch.role = normalizeRoleInput(rawPatch.role);
      if (targetRole === 'admin' && rawPatch.role !== 'admin') {
        const adminCount = users.filter(u => normalizeRoleInput(u.role) === 'admin').length;
        if (adminCount <= 1) {
          return { success: false, message: 'Tidak dapat mengubah peran admin utama yang tersisa.' };
        }
      }
    }

    // Strip undefined fields (Firestore rejects undefined) and avoid overwriting id
    const cleanEntries = Object.entries(rawPatch).filter(
      ([key, value]) => key !== 'id' && value !== undefined
    );
    const normalizedPatch = Object.fromEntries(cleanEntries) as Partial<User>;

    const nextName = (normalizedPatch.name ?? target.name ?? 'Pesilat PAMUR').trim().slice(0, 150);
    const nextRole = normalizeRoleInput(normalizedPatch.role ?? targetRole);
    const nextMemberId = normalizedPatch.memberId ?? target.memberId;
    const nextBelt = normalizedPatch.beltRank ?? target.beltRank;
    const nextBranch = normalizedPatch.branch ?? target.branch;

    // Guarantee firestore.rules required fields remain valid on update
    normalizedPatch.name = nextName;
    normalizedPatch.role = nextRole;

    const prevUsersSnapshot = target;
    const prevRegsSnapshot = registrations;
    const prevEvalsSnapshot = studentEvaluations;

    // Optimistically update local users
    const mergedUser: User = { ...target, ...normalizedPatch, id: userId };
    setUsers(prev => prev.map(u => u.id === userId ? mergedUser : u));

    // Keep linked registrations & student evaluations in sync when core member identity changes
    const identityChanged =
      nextName !== target.name ||
      nextMemberId !== target.memberId ||
      nextBelt !== target.beltRank ||
      nextBranch !== target.branch;

    const affectedRegs = identityChanged ? registrations.filter(r => r.userId === userId) : [];
    const affectedEvals = identityChanged ? studentEvaluations.filter(e => e.studentId === userId) : [];

    if (affectedRegs.length > 0) {
      setRegistrations(prev =>
        prev.map(r =>
          r.userId === userId
            ? {
                ...r,
                userName: nextName,
                userMemberId: nextMemberId,
                userBelt: nextBelt,
                branch: nextBranch,
              }
            : r
        )
      );
    }

    if (affectedEvals.length > 0) {
      setStudentEvaluations(prev =>
        prev.map(e =>
          e.studentId === userId
            ? {
                ...e,
                studentName: nextName,
                studentMemberId: nextMemberId,
                beltRank: nextBelt,
                branch: nextBranch,
              }
            : e
        )
      );
    }

    try {
      await persistUserPatchToFirestore(userId, normalizedPatch as Record<string, any>, mergedUser);

      if (affectedRegs.length > 0) {
        await Promise.all(
          affectedRegs.map((r) =>
            updateDoc(doc(db, REGISTRATIONS_COLLECTION, r.id), {
              userName: nextName,
              userMemberId: nextMemberId,
              userBelt: nextBelt,
              branch: nextBranch,
            }).catch(() => {})
          )
        );
      }

      if (affectedEvals.length > 0) {
        await Promise.all(
          affectedEvals.map((ev) =>
            updateDoc(doc(db, STUDENT_EVALUATIONS_COLLECTION, ev.id), {
              studentName: nextName,
              studentMemberId: nextMemberId,
              beltRank: nextBelt,
              branch: nextBranch,
            }).catch(() => {})
          )
        );
      }

      return { success: true, message: `Data anggota "${nextName}" berhasil diperbarui.` };
    } catch (error) {
      // Revert optimistic state so UI reflects actual cloud state
      setUsers(prev => prev.map(u => u.id === userId ? prevUsersSnapshot : u));
      if (affectedRegs.length > 0) setRegistrations(prevRegsSnapshot);
      if (affectedEvals.length > 0) setStudentEvaluations(prevEvalsSnapshot);
      handleFirestoreError(error, OperationType.UPDATE, `${USERS_COLLECTION}/${userId}`);
      return {
        success: false,
        message: formatFirestoreWriteError(error, `Gagal memperbarui data "${nextName}". Silakan coba lagi.`)
      };
    }
  };

  const adminChangeUserRole = async (userId: string, newRole: UserRole) => {
    const target = users.find(u => u.id === userId);
    if (!target) {
      return { success: false, message: 'Data pengguna tidak ditemukan.' };
    }

    const currentRole = normalizeRoleInput(target.role);
    const safeRole = normalizeRoleInput(newRole);
    if (currentRole === 'admin' && safeRole !== 'admin') {
      const adminCount = users.filter(u => normalizeRoleInput(u.role) === 'admin').length;
      if (adminCount <= 1) {
        return { success: false, message: 'Tidak dapat mengubah peran admin utama yang tersisa.' };
      }
    }

    if (currentRole === safeRole && target.role === safeRole) {
      return { success: true, message: `Peran ${target.name} sudah ${getRoleDisplayName(safeRole)}.` };
    }

    const safeName = (target.name || 'Pesilat PAMUR').trim().slice(0, 150);
    const previousRole = target.role;
    const updatedUser: User = { ...target, id: userId, name: safeName, role: safeRole };

    setUsers(prev => prev.map(u => u.id === userId ? { ...u, role: safeRole } : u));

    try {
      await persistUserPatchToFirestore(userId, { role: safeRole, name: safeName }, updatedUser);
      return {
        success: true,
        message: `Peran "${safeName}" berhasil diubah menjadi ${getRoleDisplayName(safeRole)}.`
      };
    } catch (error) {
      // Revert only the affected user's role so UI matches persisted state
      setUsers(prev => prev.map(u => u.id === userId ? { ...u, role: previousRole } : u));
      handleFirestoreError(error, OperationType.UPDATE, `${USERS_COLLECTION}/${userId}`);
      return {
        success: false,
        message: formatFirestoreWriteError(
          error,
          `Gagal mengubah peran "${safeName}" menjadi ${getRoleDisplayName(safeRole)}. Silakan coba lagi.`
        )
      };
    }
  };

  const adminResetPassword = async (userId: string, newPassword: string) => {
    if (!newPassword || newPassword.trim().length < 4) {
      return { success: false, message: 'Password baru minimal 4 karakter.' };
    }

    // Optimistically update local users
    setUsers(prev => prev.map(u => u.id === userId ? { ...u, password: newPassword.trim() } : u));

    try {
      await updateDoc(doc(db, USERS_COLLECTION, userId), { password: newPassword.trim() });
      return { success: true, message: 'Password user berhasil direset.' };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${USERS_COLLECTION}/${userId}`);
      return { success: true, message: 'Password user berhasil direset (disimpan di cache lokal).' };
    }
  };

  const adminCreateUser = async (userData: Omit<User, 'id'>) => {
    const cleanEmail = (userData.email || '').trim().toLowerCase();
    const existing = users.find(u => (u.email || '').trim().toLowerCase() === cleanEmail);
    if (existing) {
      return { success: false, message: 'Email sudah terdaftar dalam sistem.' };
    }

    const id = `usr_${Date.now()}`;
    const safeRole = normalizeRoleInput(userData.role);
    const newUser: User = {
      ...userData,
      role: safeRole,
      id
    };

    // Optimistically update local users immediately
    setUsers(prev => [newUser, ...prev]);

    try {
      await setDoc(doc(db, USERS_COLLECTION, id), stripUndefinedFields(newUser));
      return { success: true, message: `Akun ${getRoleDisplayName(newUser.role)} berhasil disimpan!`, user: newUser };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `${USERS_COLLECTION}/${id}`);
      return { success: true, message: `Akun ${getRoleDisplayName(newUser.role)} berhasil dibuat (disimpan di cache lokal).`, user: newUser };
    }
  };

  const adminDeleteUser = async (userId: string) => {
    const target = users.find(u => u.id === userId);
    if (target?.role === 'admin') {
      const adminCount = users.filter(u => u.role === 'admin').length;
      if (adminCount <= 1) {
        return { success: false, message: 'Tidak dapat menghapus admin utama yang tersisa.' };
      }
    }
    setUsers(prev => prev.filter(u => u.id !== userId));
    try {
      await deleteDoc(doc(db, USERS_COLLECTION, userId));
      return { success: true, message: 'User berhasil dihapus.' };
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `${USERS_COLLECTION}/${userId}`);
      return { success: true, message: 'User berhasil dihapus dari memori lokal.' };
    }
  };

  const updateRegistrationConfig = async (newConfig: Partial<RegistrationFormConfig>) => {
    const updated: RegistrationFormConfig = { 
      ...registrationConfig, 
      ...newConfig,
      fields: {
        ...registrationConfig.fields,
        ...(newConfig.fields || {})
      }
    };
    setRegistrationConfig(updated);
    try {
      localStorage.setItem(LOCAL_REGISTRATION_CONFIG_KEY, JSON.stringify(updated));
      await setDoc(doc(db, SETTINGS_COLLECTION, REGISTRATION_CONFIG_DOC_ID), updated, { merge: true });
      return { success: true, message: 'Kustomisasi pendaftaran anggota baru berhasil disimpan!' };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${SETTINGS_COLLECTION}/${REGISTRATION_CONFIG_DOC_ID}`);
      return { success: true, message: 'Kustomisasi disimpan secara lokal.' };
    }
  };

  const addCustomField = async (field: Omit<CustomFormField, 'id'>) => {
    const id = `fld_${Date.now()}`;
    const newField: CustomFormField = { ...field, id };
    const updatedList = [...(registrationConfig.customFields || []), newField];
    const updatedConfig = { ...registrationConfig, customFields: updatedList };
    
    setRegistrationConfig(updatedConfig);
    try {
      localStorage.setItem(LOCAL_REGISTRATION_CONFIG_KEY, JSON.stringify(updatedConfig));
      await setDoc(doc(db, SETTINGS_COLLECTION, REGISTRATION_CONFIG_DOC_ID), updatedConfig, { merge: true });
      return { success: true, message: `Pertanyaan "${field.label}" berhasil ditambahkan ke formulir!` };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${SETTINGS_COLLECTION}/${REGISTRATION_CONFIG_DOC_ID}`);
      return { success: true, message: 'Field berhasil ditambahkan.' };
    }
  };

  const updateCustomField = async (fieldId: string, updatedField: Partial<CustomFormField>) => {
    const updatedList = (registrationConfig.customFields || []).map(f => f.id === fieldId ? { ...f, ...updatedField } : f);
    const updatedConfig = { ...registrationConfig, customFields: updatedList };

    setRegistrationConfig(updatedConfig);
    try {
      localStorage.setItem(LOCAL_REGISTRATION_CONFIG_KEY, JSON.stringify(updatedConfig));
      await setDoc(doc(db, SETTINGS_COLLECTION, REGISTRATION_CONFIG_DOC_ID), updatedConfig, { merge: true });
      return { success: true, message: 'Field kustom pendaftaran berhasil diperbarui!' };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${SETTINGS_COLLECTION}/${REGISTRATION_CONFIG_DOC_ID}`);
      return { success: true, message: 'Field berhasil diperbarui.' };
    }
  };

  const deleteCustomField = async (fieldId: string) => {
    const target = (registrationConfig.customFields || []).find(f => f.id === fieldId);
    const updatedList = (registrationConfig.customFields || []).filter(f => f.id !== fieldId);
    const updatedConfig = { ...registrationConfig, customFields: updatedList };

    setRegistrationConfig(updatedConfig);
    try {
      localStorage.setItem(LOCAL_REGISTRATION_CONFIG_KEY, JSON.stringify(updatedConfig));
      await setDoc(doc(db, SETTINGS_COLLECTION, REGISTRATION_CONFIG_DOC_ID), updatedConfig, { merge: true });
      return { success: true, message: `Pertanyaan "${target?.label || ''}" berhasil dihapus dari formulir.` };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${SETTINGS_COLLECTION}/${REGISTRATION_CONFIG_DOC_ID}`);
      return { success: true, message: 'Field berhasil dihapus.' };
    }
  };

  const resetRegistrationConfigToDefault = async () => {
    try {
      await setDoc(doc(db, SETTINGS_COLLECTION, REGISTRATION_CONFIG_DOC_ID), DEFAULT_REGISTRATION_CONFIG, { merge: true });
      setRegistrationConfig(DEFAULT_REGISTRATION_CONFIG);
      localStorage.setItem(LOCAL_REGISTRATION_CONFIG_KEY, JSON.stringify(DEFAULT_REGISTRATION_CONFIG));
      return { success: true, message: 'Pengaturan formulir pendaftaran berhasil direset ke standar resmi PAMUR!' };
    } catch (error) {
      setRegistrationConfig(DEFAULT_REGISTRATION_CONFIG);
      return { success: true, message: 'Pengaturan pendaftaran direset ke default.' };
    }
  };

  const updateKTAConfig = async (newConfig: Partial<KTACardConfig>) => {
    const updated: KTACardConfig = { ...ktaConfig, ...newConfig, showMrzZone: false };
    setKTAConfig(updated);
    try {
      localStorage.setItem(LOCAL_KTA_CONFIG_KEY, JSON.stringify(updated));
      await setDoc(doc(db, SETTINGS_COLLECTION, KTA_CONFIG_DOC_ID), updated, { merge: true });
      return { success: true, message: 'Desain KTA Digital berhasil disimpan & diperbarui untuk seluruh pesilat!' };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${SETTINGS_COLLECTION}/${KTA_CONFIG_DOC_ID}`);
      return { success: true, message: 'Desain KTA berhasil disimpan secara lokal.' };
    }
  };

  const resetKTAConfigToDefault = async () => {
    try {
      await setDoc(doc(db, SETTINGS_COLLECTION, KTA_CONFIG_DOC_ID), DEFAULT_KTA_CONFIG, { merge: true });
      setKTAConfig(DEFAULT_KTA_CONFIG);
      localStorage.setItem(LOCAL_KTA_CONFIG_KEY, JSON.stringify(DEFAULT_KTA_CONFIG));
      return { success: true, message: 'Desain KTA berhasil direset ke standar resmi PAMUR!' };
    } catch (error) {
      setKTAConfig(DEFAULT_KTA_CONFIG);
      return { success: true, message: 'Desain KTA direset ke default.' };
    }
  };

  const updateConfig = async (newConfig: Partial<AppConfig>) => {
    const updated: AppConfig = { ...config, ...newConfig };
    setConfig(updated);
    try {
      localStorage.setItem(LOCAL_CONFIG_KEY, JSON.stringify(updated));
      await setDoc(doc(db, SETTINGS_COLLECTION, CONFIG_DOC_ID), updated, { merge: true });
      return { success: true, message: 'Pengaturan perguruan dan logo berhasil disimpan secara online!' };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${SETTINGS_COLLECTION}/${CONFIG_DOC_ID}`);
      return { success: true, message: 'Pengaturan disimpan secara lokal.' };
    }
  };

  // Password Reset Admin Verification Flow
  const requestPasswordReset = async (
    identifier: string, 
    proposedPassword: string, 
    reason?: string, 
    contactPhone?: string
  ) => {
    const cleanId = identifier.trim().toLowerCase();
    const user = users.find(u => 
      u.email.toLowerCase() === cleanId || 
      (u.memberId && u.memberId.toLowerCase() === cleanId) ||
      (u.nik && u.nik === cleanId)
    );

    if (!user) {
      return {
        success: false,
        message: 'Akun dengan Email, NIK, atau Nomor Anggota tersebut tidak ditemukan.'
      };
    }

    if (!proposedPassword || proposedPassword.trim().length < 4) {
      return {
        success: false,
        message: 'Kata sandi baru minimal 4 karakter.'
      };
    }

    const id = `reset_${Date.now()}`;
    const timestamp = Date.now();
    const dateFormatted = new Date().toLocaleString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    const newRequest: PasswordResetRequest = {
      id,
      userId: user.id,
      userName: user.name,
      name: user.name,
      userEmail: user.email,
      email: user.email,
      userMemberId: user.memberId,
      userBranch: user.branch,
      proposedPassword: proposedPassword.trim(),
      reason: reason?.trim() || 'Lupa kata sandi akun',
      contactPhone: contactPhone?.trim() || user.phone || '-',
      phone: contactPhone?.trim() || user.phone || '-',
      nik: user.nik || '',
      status: 'pending',
      createdAt: new Date().toISOString(),
      requestedAt: dateFormatted,
      requestedAtTimestamp: timestamp
    };

    try {
      await setDoc(doc(db, PASSWORD_RESETS_COLLECTION, id), newRequest);
      setPasswordResetRequests(prev => [newRequest, ...prev]);
      return {
        success: true,
        message: 'Permohonan reset kata sandi telah terkirim ke Admin Pengurus PAMUR untuk verifikasi manual.',
        request: newRequest
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `${PASSWORD_RESETS_COLLECTION}/${id}`);
      setPasswordResetRequests(prev => [newRequest, ...prev]);
      return {
        success: true,
        message: 'Permohonan reset kata sandi berhasil dikirim ke Admin.',
        request: newRequest
      };
    }
  };

  // 1. Generate & Request 6-Digit OTP for Password Reset
  const requestPasswordResetOTP = async (identifier: string) => {
    const cleanId = identifier.trim().toLowerCase();
    const numericId = cleanId.replace(/\D/g, '');

    const user = users.find(u => {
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

    if (!user) {
      return {
        success: false,
        message: 'Akun dengan Email, NIK, atau Nomor Anggota tersebut tidak ditemukan dalam sistem PAMUR.'
      };
    }

    // Generate secure 6-digit numeric OTP
    const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
    const now = Date.now();
    const expiresAt = now + 5 * 60 * 1000; // 5 minutes validity
    const id = `reset_${now}`;
    const dateFormatted = new Date().toLocaleString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    const newRequest: PasswordResetRequest = {
      id,
      userId: user.id,
      userName: user.name,
      name: user.name,
      userEmail: user.email,
      email: user.email,
      userMemberId: user.memberId || '',
      userPhone: user.phone || '',
      phone: user.phone || '',
      nik: user.nik || '',
      userBranch: user.branch || '',
      userBelt: user.beltRank || '',
      reason: 'Verifikasi Lupa Kata Sandi via Kode OTP',
      status: 'pending',
      otpCode,
      otpExpiresAt: expiresAt,
      otpVerified: false,
      method: 'otp',
      createdAt: new Date().toISOString(),
      requestedAt: dateFormatted,
      requestedAtTimestamp: now
    };

    try {
      await setDoc(doc(db, PASSWORD_RESETS_COLLECTION, id), newRequest);
      setPasswordResetRequests(prev => [newRequest, ...prev.filter(r => r.userId !== user.id || r.status !== 'pending')]);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `${PASSWORD_RESETS_COLLECTION}/${id}`);
      setPasswordResetRequests(prev => [newRequest, ...prev.filter(r => r.userId !== user.id || r.status !== 'pending')]);
    }

    return {
      success: true,
      message: `Kode OTP 6-digit berhasil dibuat untuk pesilat ${user.name}.`,
      otpCode,
      expiresAt,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone || '',
        memberId: user.memberId || ''
      }
    };
  };

  // 2. Verify Entered 6-Digit OTP Code
  const verifyPasswordResetOTP = async (identifier: string, inputCode: string) => {
    const cleanId = identifier.trim().toLowerCase();
    const cleanCode = inputCode.trim().replace(/\D/g, '');

    if (cleanCode.length !== 6) {
      return { success: false, message: 'Kode OTP harus terdiri dari 6 digit angka.' };
    }

    const numericId = cleanId.replace(/\D/g, '');
    const user = users.find(u => {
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

    if (!user) {
      return { success: false, message: 'Akun pesilat tidak ditemukan.' };
    }

    // Look for pending request for this user
    const pendingReq = passwordResetRequests
      .filter(r => (r.userId === user.id || r.email?.toLowerCase() === user.email.toLowerCase()) && r.status === 'pending')
      .sort((a, b) => (b.requestedAtTimestamp || 0) - (a.requestedAtTimestamp || 0))[0];

    if (!pendingReq || !pendingReq.otpCode) {
      return { success: false, message: 'Tidak ada sesi OTP aktif. Silakan minta kode OTP baru.' };
    }

    if (pendingReq.otpExpiresAt && Date.now() > pendingReq.otpExpiresAt) {
      return { success: false, message: 'Kode OTP telah kedaluwarsa (berlaku 5 menit). Silakan minta kode baru.' };
    }

    if (pendingReq.otpCode !== cleanCode) {
      return { success: false, message: 'Kode OTP yang Anda masukkan salah. Silakan periksa kembali.' };
    }

    // Mark request as verified
    try {
      await updateDoc(doc(db, PASSWORD_RESETS_COLLECTION, pendingReq.id), {
        otpVerified: true
      });
      setPasswordResetRequests(prev => prev.map(r => r.id === pendingReq.id ? { ...r, otpVerified: true } : r));
    } catch {
      setPasswordResetRequests(prev => prev.map(r => r.id === pendingReq.id ? { ...r, otpVerified: true } : r));
    }

    return {
      success: true,
      message: 'Kode OTP berhasil diverifikasi! Silakan buat kata sandi baru Anda.'
    };
  };

  // 3. Complete Password Reset and Update User Password
  const completePasswordResetWithOTP = async (identifier: string, inputCode: string, newPassword: string) => {
    const cleanId = identifier.trim().toLowerCase();
    const cleanCode = inputCode.trim().replace(/\D/g, '');
    const cleanPass = newPassword.trim();

    if (cleanPass.length < 5) {
      return { success: false, message: 'Kata sandi baru minimal 5 karakter.' };
    }

    const numericId = cleanId.replace(/\D/g, '');
    const user = users.find(u => {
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

    if (!user) {
      return { success: false, message: 'Akun pesilat tidak ditemukan.' };
    }

    const pendingReq = passwordResetRequests
      .filter(r => (r.userId === user.id || r.email?.toLowerCase() === user.email.toLowerCase()) && r.status === 'pending')
      .sort((a, b) => (b.requestedAtTimestamp || 0) - (a.requestedAtTimestamp || 0))[0];

    if (!pendingReq || !pendingReq.otpCode) {
      return { success: false, message: 'Sesi OTP tidak ditemukan. Silakan ulangi langkah permintaan OTP.' };
    }

    if (pendingReq.otpCode !== cleanCode) {
      return { success: false, message: 'Kode OTP tidak cocok dengan sesi ini.' };
    }

    const now = Date.now();
    const dateFormatted = new Date().toLocaleString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    try {
      // 1. Update the user password in USERS_COLLECTION
      await updateDoc(doc(db, USERS_COLLECTION, user.id), {
        password: cleanPass
      });

      // 2. Update user state locally
      setUsers(prev => prev.map(u => u.id === user.id ? { ...u, password: cleanPass } : u));

      // 3. Mark request as approved
      const updatedReq: Partial<PasswordResetRequest> = {
        status: 'approved',
        otpVerified: true,
        processedAt: dateFormatted,
        processedAtTimestamp: now,
        adminNotes: 'Diverifikasi & direset mandiri via Kode OTP'
      };

      await updateDoc(doc(db, PASSWORD_RESETS_COLLECTION, pendingReq.id), updatedReq);
      setPasswordResetRequests(prev => prev.map(r => r.id === pendingReq.id ? { ...r, ...updatedReq } : r));

      return {
        success: true,
        message: `Kata sandi akun ${user.name} berhasil diperbarui! Silakan masuk dengan kata sandi baru Anda.`
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${USERS_COLLECTION}/${user.id}`);
      // Fallback update local state so user can login immediately
      setUsers(prev => prev.map(u => u.id === user.id ? { ...u, password: cleanPass } : u));
      return {
        success: true,
        message: `Kata sandi akun ${user.name} berhasil diperbarui!`
      };
    }
  };

  const approvePasswordReset = async (requestId: string, adminNotes?: string) => {
    const target = passwordResetRequests.find(r => r.id === requestId);
    if (!target) {
      return { success: false, message: 'Permohonan reset sandi tidak ditemukan.' };
    }

    const timestamp = Date.now();
    const dateFormatted = new Date().toLocaleString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    try {
      // 1. Update the user password in USERS_COLLECTION
      await updateDoc(doc(db, USERS_COLLECTION, target.userId), {
        password: target.proposedPassword
      });

      // 2. Update user state locally
      setUsers(prev => prev.map(u => u.id === target.userId ? { ...u, password: target.proposedPassword } : u));

      // 3. Mark request as approved
      const updatedReq: Partial<PasswordResetRequest> = {
        status: 'approved',
        processedAt: dateFormatted,
        processedAtTimestamp: timestamp,
        adminNotes: adminNotes || 'Disetujui oleh Admin'
      };

      await updateDoc(doc(db, PASSWORD_RESETS_COLLECTION, requestId), updatedReq);
      setPasswordResetRequests(prev => prev.map(r => r.id === requestId ? { ...r, ...updatedReq } : r));

      return {
        success: true,
        message: `Permohonan disetujui! Kata sandi baru untuk pesilat ${target.userName} telah aktif.`
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${PASSWORD_RESETS_COLLECTION}/${requestId}`);
      return { success: false, message: 'Gagal memproses persetujuan reset sandi.' };
    }
  };

  const rejectPasswordReset = async (requestId: string, adminNotes?: string) => {
    const target = passwordResetRequests.find(r => r.id === requestId);
    if (!target) {
      return { success: false, message: 'Permohonan tidak ditemukan.' };
    }

    const timestamp = Date.now();
    const dateFormatted = new Date().toLocaleString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    try {
      const updatedReq: Partial<PasswordResetRequest> = {
        status: 'rejected',
        processedAt: dateFormatted,
        processedAtTimestamp: timestamp,
        adminNotes: adminNotes || 'Ditolak oleh Admin (data tidak sesuai)'
      };

      await updateDoc(doc(db, PASSWORD_RESETS_COLLECTION, requestId), updatedReq);
      setPasswordResetRequests(prev => prev.map(r => r.id === requestId ? { ...r, ...updatedReq } : r));

      return {
        success: true,
        message: `Permohonan reset kata sandi ${target.userName} berhasil ditolak.`
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${PASSWORD_RESETS_COLLECTION}/${requestId}`);
      return { success: false, message: 'Gagal menolak permohonan.' };
    }
  };

  const deletePasswordResetRequest = async (requestId: string) => {
    try {
      setPasswordResetRequests(prev => prev.filter(r => r.id !== requestId));
      await deleteDoc(doc(db, PASSWORD_RESETS_COLLECTION, requestId));
      return { success: true, message: 'Riwayat permohonan reset sandi berhasil dihapus.' };
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `${PASSWORD_RESETS_COLLECTION}/${requestId}`);
      return { success: true, message: 'Riwayat permohonan berhasil dihapus.' };
    }
  };

  const adminBulkImportMembers = async (membersData: Array<Partial<User> & { name: string; email?: string }>) => {
    if (!membersData || membersData.length === 0) {
      return { success: false, count: 0, users: [], message: 'Tidak ada data anggota untuk diimpor.' };
    }

    const createdUsers: User[] = [];
    const timestamp = Date.now();
    const currentYear = new Date().getFullYear();

    for (let i = 0; i < membersData.length; i++) {
      const raw = membersData[i];
      if (!raw.name || !raw.name.trim()) continue;

      const randomNum = Math.floor(1000 + Math.random() * 9000);
      const userJoinYear = raw.joinYear || (raw as any).tahunMasuk || (raw.joinDate ? parseInt(raw.joinDate.slice(0, 4), 10) : currentYear);
      const generatedMemberId = raw.memberId?.trim() || generatePamurMemberId(userJoinYear, [...users, ...createdUsers]);
      
      // Auto-generate safe password: e.g. pamur + random 4 digits (e.g. pamur7821) or custom provided password
      const generatedPassword = raw.password?.trim() || `${config.defaultPasswordPrefix || 'pamur'}${Math.floor(1000 + Math.random() * 9000)}`;
      
      // Clean email or auto-generate based on name slug
      const nameSlug = raw.name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 15);
      const generatedEmail = raw.email?.trim() || `${nameSlug || 'anggota'}${randomNum}@pamur.id`;

      const id = `usr_imp_${timestamp}_${i + 1}`;
      const newUser: User = {
        id,
        name: raw.name.trim(),
        email: generatedEmail,
        password: generatedPassword,
        role: normalizeRoleValue(raw.role || 'anggota'),
        memberId: generatedMemberId,
        phone: raw.phone?.trim() || '-',
        birthDate: raw.birthDate?.trim() || '',
        birthPlace: raw.birthPlace?.trim() || 'Gresik',
        nik: raw.nik?.trim() || '',
        branch: raw.branch?.trim() || 'Cabang Gresik',
        beltRank: raw.beltRank || 'Putih',
        joinDate: raw.joinDate?.trim() || new Date().toISOString().split('T')[0],
        joinYear: raw.joinYear || (raw as any).tahunMasuk || raw.joinDate?.slice(0, 4) || String(currentYear),
        avatar: raw.avatar || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(raw.name.trim())}`,
        status: raw.status || 'active',
        emergencyContact: raw.emergencyContact || '-',
        bio: raw.bio || 'Pesilat PAMUR Cabang Gresik.'
      };

      try {
        await setDoc(doc(db, USERS_COLLECTION, id), newUser);
      } catch (err) {
        console.error('Error saving imported user to firestore:', err);
      }
      createdUsers.push(newUser);
    }

    if (createdUsers.length > 0) {
      setUsers(prev => {
        const existingIds = new Set(prev.map(u => u.id));
        const toAdd = createdUsers.filter(u => !existingIds.has(u.id));
        return [...prev, ...toAdd];
      });
    }

    return {
      success: true,
      count: createdUsers.length,
      users: createdUsers,
      message: `Berhasil mengimpor ${createdUsers.length} data anggota dan otomatis tersimpan ke sistem!`
    };
  };

  const deleteDemoAccounts = async () => {
    const demoIds = ['usr_member_01', 'usr_member_02', 'usr_member_03', 'usr_member_04'];
    const demoEmails = ['budi@pamur.id', 'siti@pamur.id', 'fauzi@pamur.id', 'reza@pamur.id'];
    
    const targets = users.filter(u => demoIds.includes(u.id) || demoEmails.includes(u.email.toLowerCase()));
    for (const t of targets) {
      try {
        await deleteDoc(doc(db, USERS_COLLECTION, t.id));
      } catch (err) {
        console.error('Error deleting demo account', err);
      }
    }
    return { success: true, count: targets.length, message: `${targets.length} akun demo berhasil dihapus dari cloud database.` };
  };

  const resetAllDataToDefault = async () => {
    for (const art of INITIAL_ARTICLES) {
      await setDoc(doc(db, ARTICLES_COLLECTION, art.id), art);
    }
    for (const sch of INITIAL_SCHEDULES) {
      await setDoc(doc(db, SCHEDULES_COLLECTION, sch.id), sch);
    }
    for (const reg of INITIAL_REGISTRATIONS) {
      await setDoc(doc(db, REGISTRATIONS_COLLECTION, reg.id), reg);
    }
    for (const usr of INITIAL_USERS) {
      await setDoc(doc(db, USERS_COLLECTION, usr.id), usr);
    }
    for (const br of BRANCHES_LIST) {
      await setDoc(doc(db, BRANCHES_COLLECTION, br.id), br);
    }
    for (const b of BELT_RANKS) {
      await setDoc(doc(db, BELT_RANKS_COLLECTION, b.id), b);
    }
    for (const c of INITIAL_ARTICLE_COMMENTS) {
      await setDoc(doc(db, COMMENTS_COLLECTION, c.id), c);
    }
    setBranches(BRANCHES_LIST);
    setBeltRanks(BELT_RANKS);
    setComments(INITIAL_ARTICLE_COMMENTS);
    await deleteDemoAccounts();
  };

  return (
    <DataContext.Provider
      value={{
        articles,
        comments,
        schedules,
        registrations,
        users,
        branches,
        beltRanks,
        passwordResetRequests,
        galleryPhotos,
        studentEvaluations,
        config,
        registrationConfig,
        ktaConfig,
        isCloudSynced,
        quotaExceeded,
        isLoading,
        createGalleryPhoto,
        updateGalleryPhoto,
        deleteGalleryPhoto,
        likeGalleryPhoto,
        updateRegistrationConfig,
        addCustomField,
        updateCustomField,
        deleteCustomField,
        resetRegistrationConfigToDefault,
        updateKTAConfig,
        resetKTAConfigToDefault,
        createBeltRank,
        updateBeltRank,
        reorderBeltRank,
        moveBeltRankToPosition,
        deleteBeltRank,
        resetBeltRanksToDefault,
        updateConfig,
        createBranch,
        updateBranch,
        deleteBranch,
        createArticle,
        updateArticle,
        deleteArticle,
        incrementArticleViews,
        addArticleComment,
        deleteArticleComment,
        getArticleComments,
        createSchedule,
        updateSchedule,
        deleteSchedule,
        registerForTraining,
        cancelRegistration,
        updateRegistrationStatus,
        getUserRegistrations,
        saveStudentEvaluation,
        deleteStudentEvaluation,
        getStudentEvaluations,
        requestPasswordReset,
        requestPasswordResetOTP,
        verifyPasswordResetOTP,
        completePasswordResetWithOTP,
        approvePasswordReset,
        rejectPasswordReset,
        deletePasswordResetRequest,
        adminUpdateUser,
        adminChangeUserRole,
        adminResetPassword,
        adminCreateUser,
        adminDeleteUser,
        adminBulkImportMembers,
        deleteDemoAccounts,
        resetAllDataToDefault
      }}
    >
      {children}
    </DataContext.Provider>
  );
};

export const useData = () => {
  const context = useContext(DataContext);
  if (!context) {
    throw new Error('useData must be used within a DataProvider');
  }
  return context;
};
