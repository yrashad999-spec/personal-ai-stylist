import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  createDefaultProfile,
  DEFAULT_AI_SETTINGS,
  deleteItem,
  deleteOutfit,
  deleteUserCompletely,
  exportUserBundle,
  getMeta,
  importUserBundle,
  listItemsByUser,
  listOutfitsByUser,
  listProfiles,
  loadAISettings,
  saveAISettings,
  saveItem,
  saveItemsBatch,
  saveOutfit,
  saveProfile,
  setMeta,
} from './db/storage';
import { checkServerCapabilities } from './engine/aiService';
import { generateCuratedOutfits } from './engine/generator';
import { t } from './i18n/translations';
import {
  AppAISettings,
  Language,
  OccasionId,
  OptimizationResult,
  Outfit,
  OutfitSlotsMap,
  ScreenId,
  Season,
  StyleSchoolId,
  ThemeMode,
  UserProfile,
  WardrobeItem,
} from './types';
import { AddClothesScreen } from './components/AddClothesScreen';
import { AIOutfitsScreen } from './components/AIOutfitsScreen';
import { AnalysisView } from './components/AnalysisView';
import { FavoritesScreen } from './components/FavoritesScreen';
import { HomeScreen } from './components/HomeScreen';
import { OutfitBuilderScreen } from './components/OutfitBuilderScreen';
import { ProfileScreen } from './components/ProfileScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { ShoppingAdvisorScreen } from './components/ShoppingAdvisorScreen';
import { TryOnScreen } from './components/TryOnScreen';
import { WardrobeScreen } from './components/WardrobeScreen';
import { WelcomeScreen } from './components/WelcomeScreen';
import {
  Camera,
  Globe,
  Heart,
  Home,
  Lock,
  Menu,
  Moon,
  Plus,
  Settings,
  Shirt,
  ShoppingBag,
  Sliders,
  Sparkles,
  Sun,
  User,
  UserCheck,
  X,
} from 'lucide-react';

export default function App() {
  const [ready, setReady] = useState(false);
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [activeProfile, setActiveProfile] = useState<UserProfile | null>(null);
  const [items, setItems] = useState<WardrobeItem[]>([]);
  const [savedOutfits, setSavedOutfits] = useState<Outfit[]>([]);
  const [aiSettings, setAiSettings] = useState<AppAISettings>(DEFAULT_AI_SETTINGS);
  const [serverAiConfigured, setServerAiConfigured] = useState(false);

  const [screen, setScreen] = useState<ScreenId>('welcome');
  const [moreOpen, setMoreOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // PIN lock state for multi-user privacy
  const [pinTarget, setPinTarget] = useState<UserProfile | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState(false);

  // Active builder state shared across Builder / Analysis / Try-On
  const [builderSlots, setBuilderSlots] = useState<OutfitSlotsMap>({});
  const [occasion, setOccasion] = useState<OccasionId>('casual');
  const [styleSchool, setStyleSchool] = useState<StyleSchoolId>('smart_casual');
  const [optimization, setOptimization] = useState<OptimizationResult | null>(null);

  const lang: Language = activeProfile?.language || 'ar';
  const theme: ThemeMode = activeProfile?.theme || 'dark';
  const season: Season = activeProfile?.season || 'all';
  const tr = t(lang);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2600);
  }, []);

  // Sync HTML dir, lang, theme, and global studio backdrop
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.setAttribute('data-studio', aiSettings.studioBackdrop || 'white');
    document.documentElement.setAttribute('data-studio-shadow', aiSettings.studioShadow === false ? 'off' : 'on');
    const meta = document.getElementById('theme-color-meta');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0F0E0D' : '#F8F5F0');
  }, [lang, theme, aiSettings.studioBackdrop, aiSettings.studioShadow]);

  const loadUserWorkspace = useCallback(async (profile: UserProfile) => {
    const [uItems, uOutfits] = await Promise.all([
      listItemsByUser(profile.id),
      listOutfitsByUser(profile.id),
    ]);
    setActiveProfile(profile);
    setItems(uItems);
    setSavedOutfits(uOutfits);
    setBuilderSlots({});
    setOptimization(null);
    if (profile.preferredStyles.length > 0) {
      setStyleSchool(profile.preferredStyles[0]);
    }
    setScreen(profile.onboardingCompleted || uItems.length > 0 ? 'home' : 'welcome');
  }, []);

  // Boot app from IndexedDB
  useEffect(() => {
    (async () => {
      const [allProfiles, activeId, ai, caps] = await Promise.all([
        listProfiles(),
        getMeta<string | null>('activeUserId', null),
        loadAISettings(),
        checkServerCapabilities(),
      ]);
      setAiSettings(ai);
      setServerAiConfigured(caps.serverAiConfigured);

      let list = allProfiles;
      if (list.length === 0) {
        const def = await createDefaultProfile('دولابي الشخصي', 'ar');
        list = [def];
      }
      setProfiles(list);
      const chosen = list.find((p) => p.id === activeId) || list[0];
      await loadUserWorkspace(chosen);
      setReady(true);
    })();
  }, [loadUserWorkspace]);

  const itemMap = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);

  // Automatic real-time recalculation of curated outfits whenever wardrobe/season/profile changes
  const curatedOutfits = useMemo(() => {
    if (!activeProfile) return [];
    return generateCuratedOutfits(items, activeProfile.id, season, activeProfile, 12);
  }, [items, activeProfile, season]);

  const updateProfile = async (next: UserProfile) => {
    await saveProfile(next);
    setActiveProfile(next);
    setProfiles((prev) => prev.map((p) => (p.id === next.id ? next : p)));
  };

  const toggleLang = async () => {
    if (!activeProfile) return;
    await updateProfile({ ...activeProfile, language: lang === 'ar' ? 'en' : 'ar' });
  };

  const toggleTheme = async () => {
    if (!activeProfile) return;
    await updateProfile({ ...activeProfile, theme: theme === 'dark' ? 'light' : 'dark' });
  };

  const changeSeason = async (s: Season) => {
    if (!activeProfile) return;
    await updateProfile({ ...activeProfile, season: s });
  };

  const handleStartFromWelcome = async () => {
    if (!activeProfile) return;
    await updateProfile({ ...activeProfile, onboardingCompleted: true });
    setScreen('add');
  };

  const handleSaveItemsBatch = async (newItems: WardrobeItem[]) => {
    await saveItemsBatch(newItems);
    setItems((prev) => [...newItems, ...prev]);
    if (activeProfile && !activeProfile.onboardingCompleted) {
      await updateProfile({ ...activeProfile, onboardingCompleted: true });
    }
    showToast(
      lang === 'ar'
        ? `تم حفظ ${newItems.length} قطعة وتحديث الإطلالات تلقائيًا`
        : `Saved ${newItems.length} item(s) & refreshed outfits`
    );
  };

  const handleUpdateItem = async (updated: WardrobeItem) => {
    await saveItem(updated);
    setItems((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
    showToast(lang === 'ar' ? 'تم تحديث القطعة وإعادة تحليل الإطلالات' : 'Piece updated & outfits refreshed');
  };

  const handleDeleteItem = async (itemId: string) => {
    await deleteItem(itemId);
    setItems((prev) => prev.filter((i) => i.id !== itemId));
    setBuilderSlots((prev) => {
      const next = { ...prev };
      for (const [k, v] of Object.entries(next)) {
        if (v === itemId) delete next[k as keyof OutfitSlotsMap];
      }
      return next;
    });
    showToast(lang === 'ar' ? 'تم حذف القطعة' : 'Piece deleted');
  };

  const handleToggleFavoriteOutfit = async (outfit: Outfit) => {
    if (!activeProfile) return;
    const existing = savedOutfits.find(
      (o) => o.isFavorite && JSON.stringify(o.slots) === JSON.stringify(outfit.slots)
    );
    if (existing) {
      await deleteOutfit(existing.id);
      setSavedOutfits((prev) => prev.filter((o) => o.id !== existing.id));
      showToast(lang === 'ar' ? 'تمت الإزالة من المفضلة' : 'Removed from favorites');
    } else {
      const toSave: Outfit = {
        ...outfit,
        id: `fav_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        userId: activeProfile.id,
        isFavorite: true,
        createdAt: Date.now(),
      };
      await saveOutfit(toSave);
      setSavedOutfits((prev) => [toSave, ...prev]);
      showToast(tr.savedToFav);
    }
  };

  const handleSaveManualOutfit = async (outfit: Outfit) => {
    await saveOutfit(outfit);
    setSavedOutfits((prev) => [outfit, ...prev]);
    showToast(tr.savedToFav);
  };

  const handleRemoveSavedOutfit = async (id: string) => {
    await deleteOutfit(id);
    setSavedOutfits((prev) => prev.filter((o) => o.id !== id));
  };

  const handleOpenOutfitIn = (o: Outfit, target: ScreenId) => {
    setBuilderSlots({ ...o.slots });
    setOccasion(o.occasion);
    setStyleSchool(o.style);
    setOptimization(null);
    setScreen(target);
  };

  const handleCreateProfile = async (name: string, pin?: string) => {
    const p = await createDefaultProfile(name, lang);
    const withPin = pin ? { ...p, pin } : p;
    await saveProfile(withPin);
    setProfiles((prev) => [...prev, withPin]);
    await loadUserWorkspace(withPin);
    showToast(lang === 'ar' ? 'تم إنشاء الحساب المستقل' : 'New independent profile created');
  };

  const handleSwitchProfile = async (id: string) => {
    const target = profiles.find((p) => p.id === id);
    if (!target) return;
    if (target.pin) {
      setPinTarget(target);
      setPinInput('');
      setPinError(false);
      return;
    }
    await setMeta('activeUserId', target.id);
    await loadUserWorkspace(target);
  };

  const handleDeleteProfile = async (id: string) => {
    await deleteUserCompletely(id);
    const remaining = profiles.filter((p) => p.id !== id);
    if (remaining.length === 0) {
      const fresh = await createDefaultProfile(lang === 'ar' ? 'دولابي الشخصي' : 'My Wardrobe', lang);
      setProfiles([fresh]);
      await loadUserWorkspace(fresh);
    } else {
      setProfiles(remaining);
      await setMeta('activeUserId', remaining[0].id);
      await loadUserWorkspace(remaining[0]);
    }
    showToast(lang === 'ar' ? 'تم حذف الحساب وجميع بياناته نهائيًا' : 'Profile and all data permanently deleted');
  };

  const handleUpdateAiSettings = async (next: AppAISettings) => {
    await saveAISettings(next);
    setAiSettings(next);
    showToast(lang === 'ar' ? 'تم حفظ الإعدادات' : 'Settings saved');
  };

  const handleExportBackup = async () => {
    if (!activeProfile) return;
    const bundle = await exportUserBundle(activeProfile.id);
    if (!bundle) return;
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ai-stylist-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(lang === 'ar' ? 'تم تصدير النسخة الاحتياطية' : 'Backup exported');
  };

  const handleImportBackup = async (file: File) => {
    try {
      const txt = await file.text();
      const parsed = JSON.parse(txt);
      const profile = await importUserBundle(parsed);
      setProfiles((prev) => [...prev, profile]);
      await loadUserWorkspace(profile);
      showToast(lang === 'ar' ? 'تمت استعادة النسخة الاحتياطية بنجاح' : 'Backup restored successfully');
    } catch {
      showToast(lang === 'ar' ? 'ملف النسخة الاحتياطية غير صالح' : 'Invalid backup JSON file');
    }
  };

  if (!ready || !activeProfile) {
    return null;
  }

  if (screen === 'welcome') {
    return (
      <WelcomeScreen
        lang={lang}
        onToggleLang={toggleLang}
        onStart={handleStartFromWelcome}
      />
    );
  }

  const navItems: { id: ScreenId; label: string; icon: React.ReactNode }[] = [
    { id: 'home', label: tr.navHome, icon: <Home size={18} /> },
    { id: 'wardrobe', label: tr.navWardrobe, icon: <Shirt size={18} /> },
    { id: 'add', label: tr.navAdd, icon: <Camera size={18} /> },
    { id: 'outfits', label: tr.navOutfits, icon: <Sparkles size={18} /> },
    { id: 'builder', label: tr.navBuilder, icon: <Sliders size={18} /> },
    { id: 'analysis', label: tr.navAnalysis, icon: <Sparkles size={18} /> },
    { id: 'tryon', label: tr.navTryOn, icon: <UserCheck size={18} /> },
    { id: 'favorites', label: tr.navFavorites, icon: <Heart size={18} /> },
    { id: 'shopping', label: tr.navShopping, icon: <ShoppingBag size={18} /> },
    { id: 'profile', label: tr.navProfile, icon: <User size={18} /> },
    { id: 'settings', label: tr.navSettings, icon: <Settings size={18} /> },
  ];

  const mobileTabs: { id: ScreenId | 'more'; label: string; icon: React.ReactNode }[] = [
    { id: 'home', label: tr.navHome, icon: <Home size={20} /> },
    { id: 'wardrobe', label: tr.navWardrobe, icon: <Shirt size={20} /> },
    { id: 'outfits', label: tr.navOutfits, icon: <Sparkles size={20} /> },
    { id: 'builder', label: tr.navBuilder, icon: <Sliders size={20} /> },
    { id: 'more', label: lang === 'ar' ? 'المزيد' : 'More', icon: <Menu size={20} /> },
  ];

  return (
    <div className="app-layout">
      {/* Desktop Side Rail */}
      <aside className="side-rail">
        <div className="rail-brand">
          <img src="./icon-192.png" alt="AI Stylist" />
          <div style={{ lineHeight: 1.2 }}>
            <strong style={{ fontSize: '0.88rem', display: 'block' }}>{tr.brand}</strong>
            <span className="subtle">{tr.edition}</span>
          </div>
        </div>
        {navItems.map((n) => (
          <button
            key={n.id}
            className={`rail-item ${screen === n.id ? 'active' : ''}`}
            onClick={() => setScreen(n.id)}
          >
            {n.icon}
            <span>{n.label}</span>
          </button>
        ))}
      </aside>

      {/* Main Content */}
      <div className="app-main">
        <header className="topbar">
          <div className="season-seg" aria-label={tr.seasonLabel}>
            <button className={season === 'winter' ? 'active' : ''} onClick={() => changeSeason('winter')}>
              {tr.seasonWinter}
            </button>
            <button className={season === 'summer' ? 'active' : ''} onClick={() => changeSeason('summer')}>
              {tr.seasonSummer}
            </button>
            <button className={season === 'all' ? 'active' : ''} onClick={() => changeSeason('all')}>
              {tr.seasonAll}
            </button>
          </div>

          <div className="row" style={{ gap: 8 }}>
            <button className="btn btn-ghost btn-sm" onClick={toggleLang} aria-label="Language">
              <Globe size={15} />
              {tr.switchLang}
            </button>
            <button className="icon-btn" onClick={toggleTheme} aria-label="Theme">
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>
        </header>

        <main className="page-container">
          {screen === 'home' && (
            <HomeScreen
              lang={lang}
              season={season}
              userName={activeProfile.name}
              items={items}
              curatedOutfits={curatedOutfits}
              savedOutfits={savedOutfits}
              itemMap={itemMap}
              onNavigate={setScreen}
              onToggleFavorite={handleToggleFavoriteOutfit}
              onOpenBuilderWith={(o) => handleOpenOutfitIn(o, 'builder')}
              onAnalyzeWith={(o) => handleOpenOutfitIn(o, 'analysis')}
              onTryOnWith={(o) => handleOpenOutfitIn(o, 'tryon')}
            />
          )}
          {screen === 'wardrobe' && (
            <WardrobeScreen
              lang={lang}
              season={season}
              items={items}
              aiSettings={aiSettings}
              serverAiConfigured={serverAiConfigured}
              onUpdateAiSettings={handleUpdateAiSettings}
              onNavigate={setScreen}
              onUpdateItem={handleUpdateItem}
              onDeleteItem={handleDeleteItem}
            />
          )}
          {screen === 'add' && (
            <AddClothesScreen
              lang={lang}
              userId={activeProfile.id}
              existingItems={items}
              aiSettings={aiSettings}
              serverAiConfigured={serverAiConfigured}
              onUpdateAiSettings={handleUpdateAiSettings}
              onSaveBatch={handleSaveItemsBatch}
              onDoneNavigate={() => setScreen('wardrobe')}
            />
          )}
          {screen === 'outfits' && (
            <AIOutfitsScreen
              lang={lang}
              season={season}
              items={items}
              curatedOutfits={curatedOutfits}
              savedOutfits={savedOutfits}
              itemMap={itemMap}
              onNavigate={setScreen}
              onToggleFavorite={handleToggleFavoriteOutfit}
              onOpenBuilderWith={(o) => handleOpenOutfitIn(o, 'builder')}
              onAnalyzeWith={(o) => handleOpenOutfitIn(o, 'analysis')}
              onTryOnWith={(o) => handleOpenOutfitIn(o, 'tryon')}
            />
          )}
          {screen === 'builder' && (
            <OutfitBuilderScreen
              lang={lang}
              season={season}
              userId={activeProfile.id}
              profile={activeProfile}
              items={items}
              itemMap={itemMap}
              slots={builderSlots}
              setSlots={setBuilderSlots}
              occasion={occasion}
              setOccasion={setOccasion}
              styleSchool={styleSchool}
              setStyleSchool={setStyleSchool}
              onSaveOutfit={handleSaveManualOutfit}
              onGoAnalysis={() => setScreen('analysis')}
              onSetOptimization={setOptimization}
            />
          )}
          {screen === 'analysis' && (
            <AnalysisView
              lang={lang}
              season={season}
              profile={activeProfile}
              items={items}
              itemMap={itemMap}
              slots={builderSlots}
              occasion={occasion}
              styleSchool={styleSchool}
              optimization={optimization}
              setOptimization={setOptimization}
              onApplySlots={(s) => {
                setBuilderSlots(s);
                setOptimization(null);
                showToast(lang === 'ar' ? 'تم تطبيق الطقم المحسّن' : 'Optimized look applied');
              }}
              aiSettings={aiSettings}
              serverAiConfigured={serverAiConfigured}
            />
          )}
          {screen === 'tryon' && (
            <TryOnScreen
              lang={lang}
              season={season}
              profile={activeProfile}
              itemMap={itemMap}
              slots={builderSlots}
              occasion={occasion}
              styleSchool={styleSchool}
              aiSettings={aiSettings}
              serverAiConfigured={serverAiConfigured}
              onUpdateProfile={updateProfile}
              onNavigate={setScreen}
            />
          )}
          {screen === 'favorites' && (
            <FavoritesScreen
              lang={lang}
              savedOutfits={savedOutfits}
              itemMap={itemMap}
              onNavigate={setScreen}
              onRemoveOutfit={handleRemoveSavedOutfit}
              onOpenBuilderWith={(o) => handleOpenOutfitIn(o, 'builder')}
              onAnalyzeWith={(o) => handleOpenOutfitIn(o, 'analysis')}
              onTryOnWith={(o) => handleOpenOutfitIn(o, 'tryon')}
            />
          )}
          {screen === 'shopping' && (
            <ShoppingAdvisorScreen
              lang={lang}
              season={season}
              items={items}
              profile={activeProfile}
              itemMap={itemMap}
            />
          )}
          {screen === 'profile' && (
            <ProfileScreen lang={lang} profile={activeProfile} onSaveProfile={updateProfile} />
          )}
          {screen === 'settings' && (
            <SettingsScreen
              lang={lang}
              theme={theme}
              profiles={profiles}
              activeProfile={activeProfile}
              aiSettings={aiSettings}
              serverAiConfigured={serverAiConfigured}
              onToggleLang={toggleLang}
              onToggleTheme={toggleTheme}
              onSwitchProfile={handleSwitchProfile}
              onCreateProfile={handleCreateProfile}
              onDeleteProfile={handleDeleteProfile}
              onUpdateAiSettings={handleUpdateAiSettings}
              onExportBackup={handleExportBackup}
              onImportBackup={handleImportBackup}
            />
          )}
        </main>
      </div>

      {/* Persistent Add Piece Button */}
      {!['add', 'settings', 'profile'].includes(screen) && (
        <button className="fab-add" onClick={() => setScreen('add')} id="fab-add-piece">
          <Plus size={19} />
          <span>{tr.addPiece}</span>
        </button>
      )}

      {/* Mobile Bottom Nav */}
      <nav className="bottom-nav" aria-label="Main navigation">
        {mobileTabs.map((tab) => {
          const isActive =
            tab.id === 'more'
              ? ['analysis', 'tryon', 'favorites', 'shopping', 'profile', 'settings'].includes(screen)
              : screen === tab.id;
          return (
            <button
              key={tab.id}
              className={`bnav-btn ${isActive ? 'active' : ''}`}
              onClick={() => {
                if (tab.id === 'more') setMoreOpen(true);
                else setScreen(tab.id);
              }}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Mobile More Drawer */}
      {moreOpen && (
        <div className="modal-backdrop" onClick={() => setMoreOpen(false)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{lang === 'ar' ? 'الأقسام الأخرى' : 'More Sections'}</h3>
              <button className="icon-btn" onClick={() => setMoreOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="more-drawer-grid">
              {[
                { id: 'add' as ScreenId, label: tr.navAdd, icon: <Camera size={22} /> },
                { id: 'analysis' as ScreenId, label: tr.navAnalysis, icon: <Sparkles size={22} /> },
                { id: 'tryon' as ScreenId, label: tr.navTryOn, icon: <UserCheck size={22} /> },
                { id: 'favorites' as ScreenId, label: tr.navFavorites, icon: <Heart size={22} /> },
                { id: 'shopping' as ScreenId, label: tr.navShopping, icon: <ShoppingBag size={22} /> },
                { id: 'profile' as ScreenId, label: tr.navProfile, icon: <User size={22} /> },
                { id: 'settings' as ScreenId, label: tr.navSettings, icon: <Settings size={22} /> },
              ].map((m) => (
                <button
                  key={m.id}
                  className="more-tile"
                  onClick={() => {
                    setScreen(m.id);
                    setMoreOpen(false);
                  }}
                >
                  <span style={{ color: 'var(--accent)' }}>{m.icon}</span>
                  <span>{m.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Optional PIN Unlock Modal */}
      {pinTarget && (
        <div className="modal-backdrop" onClick={() => setPinTarget(null)}>
          <div className="modal-sheet" style={{ maxWidth: 360 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="row">
                <Lock size={17} />
                {pinTarget.name}
              </h3>
              <button className="icon-btn" onClick={() => setPinTarget(null)}>
                <X size={18} />
              </button>
            </div>
            <div className="col">
              <input
                className="input"
                type="password"
                maxLength={4}
                placeholder="••••"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                style={{ textAlign: 'center', fontSize: '1.4rem', letterSpacing: '0.4em' }}
              />
              {pinError && (
                <span className="subtle" style={{ color: 'var(--danger)' }}>
                  {lang === 'ar' ? 'رمز PIN غير صحيح' : 'Incorrect PIN'}
                </span>
              )}
              <button
                className="btn btn-primary"
                onClick={async () => {
                  if (pinInput === pinTarget.pin) {
                    await setMeta('activeUserId', pinTarget.id);
                    const tgt = pinTarget;
                    setPinTarget(null);
                    await loadUserWorkspace(tgt);
                  } else {
                    setPinError(true);
                  }
                }}
              >
                {lang === 'ar' ? 'دخول' : 'Unlock'}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && <div className="toast fade-up">{toast}</div>}
    </div>
  );
}
