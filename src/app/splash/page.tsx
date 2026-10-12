"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { SplashScreen } from "@/components/AuthScreens";
import { nativeHaptics } from "@/lib/native";
import { useAuth } from "@/lib/auth";

export default function SplashPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading } = useAuth();

  const handleFinish = () => {
    nativeHaptics.medium();
    // Check if onboarding completed cookie exists
    const hasSeenOnboarding = typeof document !== "undefined" && document.cookie.includes("saathsure_onboarding_completed=true");

    if (isAuthenticated) {
      router.replace("/home");
    } else if (!hasSeenOnboarding) {
      router.replace("/onboarding");
    } else {
      router.replace("/login");
    }
  };

  return <SplashScreen onFinish={handleFinish} />;
}
