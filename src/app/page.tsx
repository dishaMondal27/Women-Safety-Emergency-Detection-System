"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { SplashScreen } from "@/components/AuthScreens";
import { nativeHaptics } from "@/lib/native";

export default function RootPage() {
  const router = useRouter();

  const handleFinish = () => {
    nativeHaptics.medium();
    router.replace("/login");
  };

  return <SplashScreen onFinish={handleFinish} />;
}