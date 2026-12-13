"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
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
import { EvidenceAuditModal } from "@/components/EvidenceAuditModal";
import { nativeHaptics } from "@/lib/native";
import { useAuth } from "@/lib/auth/index";
import { contactsApi, notificationsApi, authenticatedFetch } from "@/lib/api";
import { Guardian } from "@/lib/mock";
import { useRouter } from "next/navigation";

export default function HomeScreen() {
  const { user, signOut, refreshUser, isLoading } = useAuth();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<
    "home" | "live-share" | "circle" | "tools" | "tips" | "safe-havens" | "history"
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
  const [showAuditModal, setShowAuditModal] = useState(false);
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
  const [activeCheckInId, setActiveCheckInId] = useState<string | null>(null);
  const [sosConfirming, setSosConfirming] = useState(false);
  const [sosError, setSosError] = useState<string | null>(null);
  const [sosBanner, setSosBanner] = useState<{
    message: string;
    shareUrl?: string;
    isSosActive?: boolean;
  } | null>(null);
  const [sosCopied, setSosCopied] = useState(false);
  const [resolvingSos, setResolvingSos] = useState(false);
  const sosTriggerPromiseRef = useRef<Promise<string | null> | null>(null);
  const sosEventIdRef = useRef<string | null>(null);

  // Hydrate any active check-in from backend on mount
  useEffect(() => {
    let mounted = true;
    authenticatedFetch("/api/checkin")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!mounted || !json?.success) return;
        const active = json.data?.active;
        if (active && active.dueAt) {
          const secs = Math.floor((new Date(active.dueAt).getTime() - Date.now()) / 1000);
          if (secs > 0) {
            setActiveCheckInId(active.id);
            setCheckInRemaining(secs);
          }
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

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

  const captureQuickTelemetry = useCallback(async () => {
    let latitude: number | undefined;
    let longitude: number | undefined;
    let batteryLevel: number | undefined;

    if (typeof navigator !== "undefined") {
      if (navigator.geolocation) {
        await new Promise<void>((resolve) => {
          const timer = setTimeout(resolve, 1500);
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              clearTimeout(timer);
              latitude = pos.coords.latitude;
              longitude = pos.coords.longitude;
              resolve();
            },
            () => {
              clearTimeout(timer);
              resolve();
            },
            { enableHighAccuracy: true, timeout: 1400, maximumAge: 10000 }
          );
        });
      }
      if ("getBattery" in navigator) {
        try {
          const bat = await (navigator as any).getBattery();
          batteryLevel = Math.round(bat.level * 100);
        } catch {}
      }
    }

    return { latitude, longitude, batteryLevel };
  }, []);

  const handleTriggerSos = useCallback(
    (triggerType?: unknown) => {
      const resolvedType =
        typeof triggerType === "string" && triggerType.trim()
          ? triggerType
          : "HOLD_TO_CONFIRM_3S";
      nativeHaptics.heavy();
      setSosError(null);
      setSosConfirming(false);
      setShowSosOverlay(true);

      const triggerPromise = (async (): Promise<string | null> => {
        try {
          const telemetry = await captureQuickTelemetry();
          const res = await authenticatedFetch("/api/sos/trigger", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              ...telemetry,
              triggerType: resolvedType,
            }),
          });
          const json = await res.json().catch(() => ({}));
          const evtId = json?.data?.emergencyEvent?.id || null;
          if (!res.ok || !evtId) {
            setSosError(json?.message || "Failed to register SOS on server.");
            return null;
          }
          sosEventIdRef.current = evtId;
          return evtId;
        } catch {
          setSosError("Network error contacting SOS service.");
          return null;
        }
      })();

      sosTriggerPromiseRef.current = triggerPromise;
    },
    [captureQuickTelemetry]
  );

  // Timed Check-In Countdown: Triggers real SOS flow if missed
  useEffect(() => {
    if (checkInRemaining === null) return;
    if (checkInRemaining <= 0) {
      setCheckInRemaining(null);
      setActiveCheckInId(null);
      setShowCheckInModal(false);
      handleTriggerSos("MISSED_CHECKIN");
      return;
    }

    const timer = setInterval(() => {
      setCheckInRemaining((prev) => {
        if (prev === null) return null;
        if (prev <= 1) return 0;
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [checkInRemaining, handleTriggerSos]);

  const handleConfirmSos = useCallback(async () => {
    setSosConfirming(true);
    setSosError(null);
    try {
      let eventId = sosEventIdRef.current;
      if (!eventId && sosTriggerPromiseRef.current) {
        eventId = await sosTriggerPromiseRef.current;
      }
      if (!eventId) {
        setSosError("Could not confirm SOS: missing event ID.");
        setSosConfirming(false);
        return;
      }

      const res = await authenticatedFetch("/api/sos/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventId }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setSosError(json?.message || "Failed to dispatch emergency alerts.");
        setSosConfirming(false);
        return;
      }

      setShowSosOverlay(false);
      sosEventIdRef.current = null;
      sosTriggerPromiseRef.current = null;
      setSosBanner({
        message: "Emergency SOS dispatched to your safety circle.",
        shareUrl: json?.data?.shareUrl,
        isSosActive: true,
      });
      loadNotificationsCount();
    } catch {
      setSosError("Network error confirming SOS.");
    } finally {
      setSosConfirming(false);
    }
  }, [loadNotificationsCount]);

  const handleCancelSos = useCallback(async () => {
    nativeHaptics.medium();
    setShowSosOverlay(false);
    try {
      let eventId = sosEventIdRef.current;
      if (!eventId && sosTriggerPromiseRef.current) {
        eventId = await sosTriggerPromiseRef.current;
      }
      if (eventId) {
        await authenticatedFetch("/api/sos/cancel", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            eventId,
            reason: "User marked as false alarm during grace countdown",
          }),
        });
      }
    } catch {}
    sosEventIdRef.current = null;
    sosTriggerPromiseRef.current = null;
    setSosError(null);
  }, []);

  const handleResolveSos = useCallback(async () => {
    setResolvingSos(true);
    try {
      const res = await authenticatedFetch("/api/v1/emergency/resolve", {
        method: "POST",
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        setSosBanner((prev) => ({
          message: json?.message || "Failed to resolve active SOS.",
          shareUrl: prev?.shareUrl,
          isSosActive: prev?.isSosActive,
        }));
        return false;
      }
      nativeHaptics.medium();
      setSosBanner({
        message: "SOS marked resolved. Safety circle notified you are safe.",
        isSosActive: false,
      });
      loadNotificationsCount();
      return true;
    } catch {
      return false;
    } finally {
      setResolvingSos(false);
    }
  }, [loadNotificationsCount]);

  const handleCopySosLink = useCallback(async (url: string) => {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        setSosCopied(true);
        setTimeout(() => setSosCopied(false), 2000);
      }
    } catch {
      // Clipboard may be blocked on non-HTTPS origins; user can tap Open instead
    }
  }, []);

  const handleStartCheckIn = useCallback(
    async (minutes: number) => {
      const res = await authenticatedFetch("/api/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ durationMinutes: minutes, activityName: "Timed Safety Check-In" }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        throw new Error(json?.message || "Failed to start check-in");
      }
      setActiveCheckInId(json.data?.id || null);
      setCheckInRemaining(minutes * 60);
      loadNotificationsCount();
    },
    [loadNotificationsCount]
  );

  const handleConfirmSafeCheckIn = useCallback(async () => {
    if (activeCheckInId) {
      const res = await authenticatedFetch("/api/checkin", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ checkInId: activeCheckInId, action: "confirm_safe" }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        throw new Error(json?.message || "Failed to confirm safe check-in");
      }
    }
    setActiveCheckInId(null);
    setCheckInRemaining(null);
    loadNotificationsCount();
  }, [activeCheckInId, loadNotificationsCount]);

  const handleExtendCheckIn = useCallback(
    async (extraMinutes: number) => {
      if (activeCheckInId) {
        const res = await authenticatedFetch("/api/checkin", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            checkInId: activeCheckInId,
            action: "extend",
            additionalMinutes: extraMinutes,
          }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.success) {
          throw new Error(json?.message || "Failed to extend check-in");
        }
      }
      setCheckInRemaining((prev) => (prev ?? 0) + extraMinutes * 60);
    },
    [activeCheckInId]
  );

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
        setSosBanner({
          message: res.error || "Failed to add emergency contact. Please check details and try again.",
        });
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
      setSosBanner({
        message: err.message || "An unexpected error occurred while saving the guardian.",
      });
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
        userName={userName}
        isLoading={isLoading}
      />

      {/* Main Tab Screen View */}
      <main
        className={`flex-1 w-full pt-16 overflow-x-hidden ${
          activeTab === "live-share"
            ? "pb-[72px] h-[100dvh] flex flex-col overflow-y-hidden"
            : "pb-24"
        }`}
      >
        {sosBanner && (
          <div
            className={`mx-4 mt-2 p-3 rounded-xl text-white text-xs shadow-md transition-colors shrink-0 ${
              sosBanner.isSosActive === false
                ? "bg-emerald-600"
                : "bg-rose-600"
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1 min-w-0">
                <p className="font-bold leading-snug">{sosBanner.message}</p>
                {sosBanner.shareUrl && (
                  <p
                    title={sosBanner.shareUrl}
                    className="text-[11px] text-rose-100 truncate mt-0.5"
                  >
                    Live Link: {sosBanner.shareUrl}
                  </p>
                )}
              </div>
              <button
                onClick={() => setSosBanner(null)}
                className="shrink-0 px-2.5 py-1 rounded-lg bg-white/20 hover:bg-white/30 font-semibold transition-colors"
              >
                Dismiss
              </button>
            </div>

            {(sosBanner.shareUrl || sosBanner.isSosActive) && (
              <div className="flex flex-wrap items-center gap-1.5 mt-2.5 pt-2 border-t border-white/15">
                {sosBanner.shareUrl && (
                  <>
                    <button
                      onClick={() => handleCopySosLink(sosBanner.shareUrl!)}
                      className="px-2.5 py-1 rounded-lg bg-white/20 hover:bg-white/30 font-semibold inline-flex items-center gap-1 transition-colors"
                    >
                      <span className="material-symbols-outlined text-[13px]">
                        {sosCopied ? "check" : "content_copy"}
                      </span>
                      {sosCopied ? "Copied Link" : "Copy Link"}
                    </button>
                    <a
                      href={sosBanner.shareUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1 rounded-lg bg-white/20 hover:bg-white/30 font-semibold inline-flex items-center gap-1 transition-colors"
                    >
                      <span className="material-symbols-outlined text-[13px]">
                        open_in_new
                      </span>
                      Open
                    </a>
                  </>
                )}
                {sosBanner.isSosActive && (
                  <button
                    onClick={handleResolveSos}
                    disabled={resolvingSos}
                    className="ml-auto px-3 py-1 rounded-lg bg-white text-rose-700 hover:bg-rose-50 font-bold inline-flex items-center gap-1 transition-colors disabled:opacity-60"
                  >
                    <span className="material-symbols-outlined text-[14px]">
                      verified
                    </span>
                    {resolvingSos ? "Resolving..." : "I'm Safe"}
                  </button>
                )}
              </div>
            )}
          </div>
        )}
        {activeTab === "home" && (
          <BentoHomeScreen
            userName={userName}
            isLoading={isLoading}
            guardians={guardians}
            onSosTriggered={handleTriggerSos}
            onNavigateTab={setActiveTab}
            onOpenFakeCall={() => setShowFakeCall(true)}
            onOpenSafeHavens={() => setActiveTab("safe-havens")}
            onAddGuardian={() => setShowContactModal(true)}
            checkInRemaining={checkInRemaining}
            onOpenCheckIn={() => setShowCheckInModal(true)}
            onExtendCheckIn={(mins) => {
              handleExtendCheckIn(mins).catch(() => {});
            }}
            onConfirmSafeCheckIn={() => {
              handleConfirmSafeCheckIn().catch(() => {});
            }}
          />
        )}

        {activeTab === "live-share" && (
          <LiveLocationEscortScreen
            onStopSharing={() => setActiveTab("home")}
            guardians={guardians}
            hasActiveSos={Boolean(sosBanner?.isSosActive)}
            onImSafe={async () => {
              if (sosBanner?.isSosActive) {
                await handleResolveSos();
              }
              if (activeCheckInId) {
                await handleConfirmSafeCheckIn();
              }
            }}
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

        {activeTab === "safe-havens" && (
          <div className="space-y-2">
            <div className="px-4 pt-2">
              <button
                onClick={() => setActiveTab("home")}
                className="inline-flex items-center gap-1 text-xs font-bold text-primary dark:text-primary-fixed hover:underline"
              >
                <span className="material-symbols-outlined text-[16px]">arrow_back</span>
                Back to Dashboard
              </button>
            </div>
            <NearbyHelpScreen />
          </div>
        )}

        {activeTab === "history" && (
          <div className="space-y-2">
            <div className="px-4 pt-2">
              <button
                onClick={() => setActiveTab("home")}
                className="inline-flex items-center gap-1 text-xs font-bold text-primary dark:text-primary-fixed hover:underline"
              >
                <span className="material-symbols-outlined text-[16px]">arrow_back</span>
                Back to Dashboard
              </button>
            </div>
            <EmergencyHistoryScreen />
          </div>
        )}
      </main>

      {/* Fixed Bottom Tab Bar */}
      <BottomTabBar
        activeTab={
          activeTab === "safe-havens" || activeTab === "history" ? "home" : activeTab
        }
        onTabChange={setActiveTab}
        onSosTrigger={handleTriggerSos}
      />

      {/* Overlays and Modals */}
      {showSosOverlay && (
        <SosConfirmationOverlay
          onCancel={handleCancelSos}
          onEscalateNow={handleConfirmSos}
          countdownSeconds={5}
          guardiansCount={guardians?.length ?? 0}
          isConfirming={sosConfirming}
          error={sosError}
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
          onNotificationsRead={(remaining) =>
            setUnreadCount(typeof remaining === "number" ? remaining : 0)
          }
        />
      )}

      <SafetyCheckInModal
        isOpen={showCheckInModal}
        onClose={() => setShowCheckInModal(false)}
        onTriggerSos={() => handleTriggerSos("CHECKIN_MANUAL_SOS")}
        checkInRemaining={checkInRemaining}
        onStartCheckIn={handleStartCheckIn}
        onCancelCheckIn={handleConfirmSafeCheckIn}
        onExtendCheckIn={handleExtendCheckIn}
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
              onOpenHistory={() => {
                setShowProfileModal(false);
                setActiveTab("history");
              }}
              onOpenSafeHavens={() => {
                setShowProfileModal(false);
                setActiveTab("safe-havens");
              }}
              onOpenAuditLogs={() => {
                setShowProfileModal(false);
                setShowAuditModal(true);
              }}
              onOpenSafetyTips={() => {
                setShowProfileModal(false);
                setActiveTab("tips");
              }}
              onLogout={handleSignOut}
            />
          </div>
        </div>
      )}

      <EvidenceAuditModal
        isOpen={showAuditModal}
        onClose={() => setShowAuditModal(false)}
      />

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
