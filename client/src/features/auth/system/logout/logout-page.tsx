"use client";

import { useAppContext } from "@/components/app-provider";
import { Role } from "@/constants/type";
import {
  decodeToken,
  getAccessTokenFromLocalStorage,
  getRefreshTokenFromLocalStorage,
} from "@/lib/utils";
import { useLogoutMutation } from "@/queries/useAuth";
import { useGuestLogoutMutation } from "@/queries/useGuest";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef } from "react";
import { useTranslations } from "next-intl";

function Logout() {
  const { mutateAsync } = useLogoutMutation();
  const { mutateAsync: guestMutateAsync } = useGuestLogoutMutation();
  const router = useRouter();
  const { role, setRole, disconnectSocket } = useAppContext();
  const searchParams = useSearchParams();
  const refreshTokenFromUrl = searchParams.get("refreshToken");
  const accessTokenFromUrl = searchParams.get("accessToken");
  const t = useTranslations('auth');

  const isLoggingOutRef = useRef(false);

  useEffect(() => {
    if (isLoggingOutRef.current) return;

    const storedAccessToken = getAccessTokenFromLocalStorage();
    const storedRefreshToken = getRefreshTokenFromLocalStorage();
    const hasMatchingToken =
      (refreshTokenFromUrl && refreshTokenFromUrl === storedRefreshToken) ||
      (accessTokenFromUrl && accessTokenFromUrl === storedAccessToken) ||
      (!refreshTokenFromUrl && !accessTokenFromUrl && Boolean(storedAccessToken || storedRefreshToken || role));

    if (!hasMatchingToken) {
      router.push("/");
      return;
    }

    const tokenForRole = storedAccessToken || storedRefreshToken;
    const effectiveRole = role ?? (tokenForRole ? decodeToken(tokenForRole)?.role : undefined);
    const performLogout = effectiveRole === Role.Guest ? guestMutateAsync : mutateAsync;

    isLoggingOutRef.current = true;
    performLogout()
      .catch((error) => {
        console.error("Logout error:", error);
      })
      .finally(() => {
        setRole();
        disconnectSocket();
        router.push("/login");
        setTimeout(() => {
          isLoggingOutRef.current = false;
        }, 1000);
      });
  }, [mutateAsync, guestMutateAsync, router, refreshTokenFromUrl, accessTokenFromUrl, role, setRole, disconnectSocket]);
  return <div>{t('logout')}....</div>;
}
export default function LogoutPage() {
  return (
    <Suspense>
      <Logout />
    </Suspense>
  );
}

