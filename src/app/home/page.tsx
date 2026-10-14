"use client";

import React, { useState, useEffect, useCallback } from "react";
import dynamic from "next/dynamic";
import { TopBar, BottomTabBar } from "@/components/ui/Navigation";
import { BentoHomeScreen } from "@/components/BentoHomeScreen";
import { EmergencyContactsScreen } from "@/components/EmergencyContactsScreen";
const LiveLocationEscortScreen = dynamic(
  () =>
    import("@/components/LiveLocationEscortScreen").then(
      (mod) => mod.LiveLocationEscortScreen
    ),
  { ssr: false }
);
import { SafetyToolsScreen } from "@/components/SafetyToolsScreen";
import { NearbyHelpScreen } from "@/components/NearbyHelpScreen";
import { SafetyTipsScreen } from "@/components/SafetyTipsScreen";
import { ProfileScreen } from "@/components/ProfileScreen";
import { EmergencyHistoryScreen } from "@/components/EmergencyHistoryScreen";
import { NotificationCenterModal } from "@/components/NotificationCenterModal";
import { SafetyCheckInModal } from "@/components/SafetyCheckInModal";
import { FakeCallModal } from "@/components/FakeCallModal";
import { SosConfirmationOverlay } from "@/components/SosConfirmationOverlay";
import { FirstRunDisclaimerModal } from "@/components/FirstRunDisclaimerModal";
import { ContactModal } from "@/components/ContactModal";
import { GuardianInviteModal } from "@/components/GuardianInviteModal";
import { EditProfileModal } from "@/components/EditProfileModal";
import { nativeHaptics } from "@/lib/native";
import { useAuth } from "@/lib/auth";
import { contactsApi, notificationsApi } from "@/lib/api";
import { Guardian } from "@/lib/mock";
import { useRouter } from "next/navigation";

export default function HomeScreen() {
  const { user, signOut, refreshUser, isLoading } = useAuth();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<
    "home" | "live-share" | "circle" | "tools" | "tips"
  >("home");

  // Modals & Overlays
  const [showSosOverlay, setShowSosOverlay] = useState(false);
  const [showFakeCall, setShowFakeCall] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showCheckInModal, setShowCheckInModal] = useState(false);
  const [showDisclaimer, setShowDisclaimer] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showEditProfile, setShowEditProfile] = useState(false);
  const [showContactModal, setShowContactModal] = useState(false);
  const [pendingInvite, setPendingInvite] = useState<{
    guardianName: string;
    phone: string;
    inviteUrl: string;
    whatsAppUrl?: string;
    smsSent?: boolean;
  } | null>(null);
  const [guardians, setGuardians] = useState<Guardian[] | undefined>(undefined);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [checkInRemaining, setCheckInRemaining] = useState<number | null>(null);

  // Timed Check-In Countdown: Triggers existing SOS flow if missed
  useEffect(() => {
    if (checkInRemaining === null) return;
    if (checkInRemaining <= 0) {
      setCheckInRemaining(null);
      setShowCheckInModal(false);
      nativeHaptics.heavy();
      setShowSosOverlay(true);
      return;
    }

    const timer = setInterval(() => {
      setCheckInRemaining((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          clearInterval(timer);
          setShowCheckInModal(false);
          nativeHaptics.heavy();
          setShowSosOverlay(true);
          return null;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [checkInRemaining]);

  const loadNotificationsCount = useCallback(async () => {
    try {
      const data = await notificationsApi.getAll();
      setUnreadCount(data.unreadCount ?? 0);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadNotificationsCount();
    const interval = setInterval(loadNotificationsCount, 10000);
    return () => clearInterval(interval);
  }, [loadNotificationsCount]);

  const loadGuardians = useCallback(async () => {
    try {
      const data = await contactsApi.getAll();
      setGuardians(data);
    } catch {
      setGuardians([]);
    }
  }, []);

  useEffect(() => {
    loadGuardians();
  }, [loadGuardians]);

  const userName = user?.name || "";
  const userEmail = user?.email || "";
  const userPhone = user?.phone || null;
  const userAvatar = (user?.medicalId as any)?.avatarUrl || undefined;

  const handleTriggerSos = () => {
    nativeHaptics.heavy();
    setShowSosOverlay(true);
  };

  const handleCancelSos = () => {
    nativeHaptics.medium();
    setShowSosOverlay(false);
  };

  const handleSignOut = async () => {
    await signOut();
    router.replace("/login");
  };

  const handleSaveContact = async (contactData: {
    name: string;
    phone: string;
    priorityTier: number;
    relation?: string;
  }) => {
    try {
      const res = await contactsApi.create({
        name: contactData.name,
        phone: contactData.phone,
        priorityTier: contactData.priorityTier,
        relation: contactData.relation,
      });

      if (!res.success) {
        alert(res.error || "Failed to add emergency contact. Please check details and try again.");
        return;
      }

      setShowContactModal(false);
      nativeHaptics.medium();
      await loadGuardians();

      // Show invite delivery modal with WhatsApp and Copy Link options
      if (res.invite) {
        setPendingInvite({
          guardianName: contactData.name,
          phone: contactData.phone,
          inviteUrl: res.invite.inviteUrl,
          whatsAppUrl: res.invite.whatsAppUrl,
          smsSent: res.invite.smsSent,
        });
      }
    } catch (err: any) {
      alert(err.message || "An unexpected error occurred while saving the guardian.");
    }
  };

  return (
    <div className="w-full min-h-screen bg-surface dark:bg-[#150D1E] flex flex-col justify-between relative">
      {/* Top App Bar with Logo & Status */}
      <TopBar
        onProfileClick={() => setShowProfileModal(true)}
        onNotificationClick={() => setShowNotifications(true)}
        unreadCount={unreadCount}
        isShieldActive={true}
        avatarUrl={userAvatar}
        isLoading={isLoading}
      />

      {/* Main Tab Screen View */}
      <main className="flex-1 w-full pt-16 pb-24 overflow-x-hidden">
        {activeTab === "home" && (
          <BentoHomeScreen
            userName={userName}
            isLoading={isLoading}
            guardians={guardians}
            onSosTriggered={handleTriggerSos}
            onNavigateTab={setActiveTab}
            onOpenFakeCall={() => setShowFakeCall(true)}
            onOpenSafeHavens={() => setActiveTab("tools")}
          />
        )}

        {activeTab === "live-share" && (
          <LiveLocationEscortScreen
            onStopSharing={() => setActiveTab("home")}
            guardians={guardians}
          />
        )}

        {activeTab === "circle" && (
          <EmergencyContactsScreen
            guardians={guardians}
            onAddGuardian={() => setShowContactModal(true)}
            onEditGuardian={(updated) => {
              setGuardians((prev) =>
                prev?.map((g) => (g.id === updated.id ? updated : g))
              );
            }}
            onDeleteGuardian={(deletedId) => {
              setGuardians((prev) =>
                prev?.filter((g) => g.id !== deletedId)
              );
            }}
          />
        )}

        {activeTab === "tools" && (
          <SafetyToolsScreen
            onOpenFakeCall={() => setShowFakeCall(true)}
            onOpenCheckIn={() => setShowCheckInModal(true)}
            onTriggerSos={handleTriggerSos}
            checkInRemaining={checkInRemaining}
          />
        )}

        {activeTab === "tips" && <SafetyTipsScreen />}
      </main>

      {/* Fixed Bottom Tab Bar */}
      <BottomTabBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onSosTrigger={handleTriggerSos}
      />

      {/* Overlays and Modals */}
      {showSosOverlay && (
        <SosConfirmationOverlay
          onCancel={handleCancelSos}
          onEscalateNow={() => {
            alert("Live coordinates & discrete audio streamed to 4 guardians!");
            setShowSosOverlay(false);
          }}
          countdownSeconds={5}
        />
      )}

      <FakeCallModal
        isOpen={showFakeCall}
        onClose={() => setShowFakeCall(false)}
        config={{
          callerName: "Dad (Mobile)",
          callerSubtitle: "+91 98765 43210",
        }}
      />

      {showNotifications && (
        <NotificationCenterModal
          onClose={() => setShowNotifications(false)}
          onNotificationsRead={() => setUnreadCount(0)}
        />
      )}

      <SafetyCheckInModal
        isOpen={showCheckInModal}
        onClose={() => setShowCheckInModal(false)}
        onTriggerSos={handleTriggerSos}
        checkInRemaining={checkInRemaining}
        onStartCheckIn={(minutes) => {
          setCheckInRemaining(minutes * 60);
        }}
        onCancelCheckIn={() => {
          setCheckInRemaining(null);
        }}
        onExtendCheckIn={(extraMinutes) => {
          setCheckInRemaining((prev) => (prev ?? 0) + extraMinutes * 60);
        }}
      />

      {showDisclaimer && (
        <FirstRunDisclaimerModal onAccept={() => setShowDisclaimer(false)} />
      )}

      {showProfileModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-[430px] bg-surface dark:bg-[#150D1E] rounded-t-2xl sm:rounded-2xl shadow-2xl border-t sm:border border-primary/20 max-h-[90vh] overflow-y-auto pb-safe">
            <div className="sticky top-0 bg-surface/95 dark:bg-[#150D1E]/95 backdrop-blur px-4 py-3 flex items-center justify-between border-b border-primary/10">
              <h3 className="font-bold text-sm text-on-surface">Account &amp; Settings</h3>
              <button
                onClick={() => setShowProfileModal(false)}
                className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant hover:bg-surface-container-high transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
            <ProfileScreen
              userName={userName}
              userEmail={userEmail}
              userPhone={userPhone}
              userAvatar={userAvatar}
              isLoading={isLoading}
              onEditProfile={() => setShowEditProfile(true)}
              onLogout={handleSignOut}
            />
          </div>
        </div>
      )}

      {showEditProfile && (
        <EditProfileModal
          isOpen={showEditProfile}
          onClose={() => setShowEditProfile(false)}
          onProfileUpdated={async () => {
            await refreshUser();
          }}
          initialData={{
            name: userName,
            email: userEmail,
            phone: userPhone,
            avatarUrl: userAvatar,
          }}
        />
      )}

      {showContactModal && (
        <ContactModal
          isOpen={showContactModal}
          onClose={() => setShowContactModal(false)}
          onSave={handleSaveContact}
        />
      )}

      {pendingInvite && (
        <GuardianInviteModal
          isOpen={!!pendingInvite}
          onClose={() => setPendingInvite(null)}
          guardianName={pendingInvite.guardianName}
          phone={pendingInvite.phone}
          inviteUrl={pendingInvite.inviteUrl}
          whatsAppUrl={pendingInvite.whatsAppUrl}
          smsSent={pendingInvite.smsSent}
        />
      )}
    </div>
  );
}
