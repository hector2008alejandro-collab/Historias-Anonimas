import React, { useState, useEffect } from 'react';
import { 
  auth, 
  db, 
  googleProvider 
} from './firebase';
import { 
  signInWithPopup, 
  onAuthStateChanged, 
  signOut,
  User as FirebaseUser 
} from 'firebase/auth';
import { 
  collection, 
  query, 
  orderBy, 
  onSnapshot, 
  addDoc, 
  serverTimestamp, 
  doc, 
  getDoc, 
  setDoc,
  Timestamp
} from 'firebase/firestore';
import { 
  MessageSquare, 
  Plus, 
  LogOut, 
  User as UserIcon, 
  Send,
  Ghost,
  AlertCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- Types ---
interface Story {
  id: string;
  content: string;
  authorNickname: string;
  authorUid: string;
  createdAt: Timestamp;
}

interface UserProfile {
  uid: string;
  nickname: string;
  email: string;
}

// --- Components ---

const AdSection = ({ className }: { className?: string }) => (
  <div className={cn("ad-placeholder min-h-[100px] w-full my-6", className)}>
    <div className="flex flex-col items-center gap-1">
      <span className="opacity-50 font-semibold">Anuncio de Google</span>
      <span className="text-[10px] opacity-30">Espacio reservado para AdSense</span>
    </div>
  </div>
);

const StoryCard = ({ story }: { story: Story, key?: React.Key }) => (
  <motion.div 
    layout
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, scale: 0.95 }}
    className="bg-white p-6 rounded-2xl border border-neutral-100 shadow-sm hover:shadow-md transition-shadow group"
  >
    <div className="flex items-center gap-2 mb-4">
      <div className="w-8 h-8 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-500">
        <Ghost size={16} />
      </div>
      <span className="font-semibold text-sm text-neutral-700">@{story.authorNickname}</span>
      <span className="text-xs text-neutral-400 ml-auto">
        {story.createdAt?.toDate().toLocaleDateString()}
      </span>
    </div>
    <p className="text-neutral-800 leading-relaxed whitespace-pre-wrap">
      {story.content}
    </p>
  </motion.div>
);

export default function App() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [stories, setStories] = useState<Story[]>([]);
  const [newStory, setNewStory] = useState('');
  const [nicknameInput, setNicknameInput] = useState('');
  const [isSettingNickname, setIsSettingNickname] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Auth Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        const docRef = doc(db, 'users', u.uid);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          setProfile(docSnap.data() as UserProfile);
        } else {
          setIsSettingNickname(true);
        }
      } else {
        setProfile(null);
      }
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  // Stories Listener
  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, 'stories'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const docs = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Story[];
      setStories(docs);
    });
    return unsubscribe;
  }, [user]);

  const handleLogin = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setError('Error al iniciar sesión con Google');
    }
  };

  const handleSetNickname = async () => {
    if (!user || !nicknameInput.trim()) return;
    const cleanNickname = nicknameInput.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
    
    if (cleanNickname.length < 3) {
      setError('El nickname debe tener al menos 3 caracteres');
      return;
    }

    try {
      // Check if nickname exists
      const nickRef = doc(db, 'nicknames', cleanNickname);
      const nickSnap = await getDoc(nickRef);
      
      if (nickSnap.exists()) {
        setError('Este nickname ya está en uso');
        return;
      }

      // Create profile and nickname registry
      await setDoc(doc(db, 'users', user.uid), {
        uid: user.uid,
        nickname: cleanNickname,
        email: user.email,
        createdAt: serverTimestamp()
      });

      await setDoc(nickRef, { uid: user.uid });

      setProfile({ uid: user.uid, nickname: cleanNickname, email: user.email! });
      setIsSettingNickname(false);
      setError(null);
    } catch (err) {
      setError('Error al guardar el nickname');
    }
  };

  const handlePostStory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !newStory.trim()) return;

    try {
      await addDoc(collection(db, 'stories'), {
        content: newStory,
        authorNickname: profile.nickname,
        authorUid: profile.uid,
        createdAt: serverTimestamp()
      });
      setNewStory('');
      setError(null);
    } catch (err) {
      setError('Error al publicar la historia');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-neutral-50">
        <div className="animate-pulse flex flex-col items-center gap-4">
          <Ghost className="text-neutral-300" size={48} />
          <p className="text-neutral-400 font-medium">Cargando...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-neutral-50">
        <motion.div 
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-md w-full text-center space-y-8"
        >
          <div className="space-y-2">
            <h1 className="text-5xl font-serif italic text-neutral-900 tracking-tight">Historias Anónimas</h1>
            <p className="text-neutral-500">Comparte lo que sientes, sin juicios.</p>
          </div>
          
          <button 
            onClick={handleLogin}
            className="w-full flex items-center justify-center gap-3 bg-white border border-neutral-200 py-4 px-6 rounded-2xl shadow-sm hover:shadow-md hover:bg-neutral-50 transition-all font-medium text-neutral-700"
          >
            <img src="https://www.google.com/favicon.ico" alt="Google" className="w-5 h-5" />
            Ingresar con Google
          </button>

          <AdSection />
        </motion.div>
      </div>
    );
  }

  if (isSettingNickname) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-neutral-50">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full bg-white p-8 rounded-3xl shadow-xl border border-neutral-100"
        >
          <h2 className="text-2xl font-bold mb-2">Elige tu Nickname</h2>
          <p className="text-neutral-500 mb-6 text-sm">Este será tu identidad anónima en la plataforma.</p>
          
          <div className="space-y-4">
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400 font-medium">@</span>
              <input 
                type="text"
                value={nicknameInput}
                onChange={(e) => setNicknameInput(e.target.value)}
                placeholder="tu_nombre_secreto"
                className="w-full pl-10 pr-4 py-3 bg-neutral-50 border border-neutral-200 rounded-xl focus:ring-2 focus:ring-neutral-900 focus:border-transparent outline-none transition-all"
              />
            </div>
            
            {error && (
              <div className="flex items-center gap-2 text-red-500 text-sm bg-red-50 p-3 rounded-lg">
                <AlertCircle size={16} />
                {error}
              </div>
            )}

            <button 
              onClick={handleSetNickname}
              className="w-full bg-neutral-900 text-white py-3 rounded-xl font-semibold hover:bg-neutral-800 transition-colors"
            >
              Comenzar
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-neutral-50 pb-20">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-white/80 backdrop-blur-md border-bottom border-neutral-100 px-6 py-4">
        <div className="max-w-2xl mx-auto flex items-center justify-between">
          <h1 className="text-xl font-serif italic font-bold">Historias</h1>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 px-3 py-1.5 bg-neutral-100 rounded-full text-sm font-medium text-neutral-600">
              <UserIcon size={14} />
              @{profile?.nickname}
            </div>
            <button 
              onClick={() => signOut(auth)}
              className="p-2 text-neutral-400 hover:text-red-500 transition-colors"
              title="Cerrar sesión"
            >
              <LogOut size={20} />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-6 pt-8 space-y-8">
        {/* Create Story */}
        <section className="bg-white p-6 rounded-3xl shadow-sm border border-neutral-100">
          <form onSubmit={handlePostStory} className="space-y-4">
            <textarea 
              value={newStory}
              onChange={(e) => setNewStory(e.target.value)}
              placeholder="¿Qué tienes en mente hoy?"
              className="w-full min-h-[120px] p-4 bg-neutral-50 border-none rounded-2xl focus:ring-0 text-neutral-800 placeholder:text-neutral-400 resize-none"
              maxLength={5000}
            />
            <div className="flex items-center justify-between">
              <span className="text-xs text-neutral-400">
                {newStory.length} / 5000
              </span>
              <button 
                type="submit"
                disabled={!newStory.trim()}
                className="flex items-center gap-2 bg-neutral-900 text-white px-6 py-2.5 rounded-full font-semibold hover:bg-neutral-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
              >
                Publicar
                <Send size={16} />
              </button>
            </div>
          </form>
        </section>

        <AdSection />

        {/* Feed */}
        <section className="space-y-6">
          <h2 className="text-sm font-bold uppercase tracking-widest text-neutral-400 px-2">Recientes</h2>
          <div className="space-y-4">
            <AnimatePresence mode="popLayout">
              {stories.map(story => (
                <StoryCard key={story.id} story={story} />
              ))}
            </AnimatePresence>
            
            {stories.length === 0 && (
              <div className="text-center py-20 text-neutral-400">
                <MessageSquare className="mx-auto mb-4 opacity-20" size={48} />
                <p>No hay historias aún. ¡Sé el primero!</p>
              </div>
            )}
          </div>
        </section>

        <AdSection />
      </main>

      {/* Floating Action Button (Mobile) */}
      <button className="fixed bottom-6 right-6 w-14 h-14 bg-neutral-900 text-white rounded-full shadow-lg flex items-center justify-center hover:scale-110 transition-transform md:hidden">
        <Plus size={24} />
      </button>
    </div>
  );
}

