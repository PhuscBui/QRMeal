"use client";

import { useAppContext } from "@/components/app-provider";
import { checkAndRefreshToken } from "@/lib/utils";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

// Những page sau sẽ không check refresh token
const UNAUTHENTICATED_PATH = [
  "/login",
  "/logout",
  "/refresh-token",
  "/customer/login",
  "/customer/register",
];
export default function RefreshToken() {
  const pathname = usePathname();
  const router = useRouter();
  const { disconnectSocket } = useAppContext();
  useEffect(() => {
    const pathnameWithoutLocale = pathname.replace(/^\/(vi|en)(?=\/|$)/, "") || "/";
    if (UNAUTHENTICATED_PATH.includes(pathnameWithoutLocale)) return;

    let interval: NodeJS.Timeout | string | number | undefined = undefined;
    // Phải gọi lần đầu tiên, vì interval sẽ chạy sau thời gian TIMEOUT
    checkAndRefreshToken({
      onError: () => {
        clearInterval(interval);
        disconnectSocket();
        router.push("/login");
      },
    });
    const TIMEOUT = 10000;
    interval = setInterval(
      () =>
        checkAndRefreshToken({
          onError: () => {
            clearInterval(interval);
            disconnectSocket();
            router.push("/login");
          },
        }),
      TIMEOUT
    );
    return () => {
      clearInterval(interval);
    };
  }, [pathname, router, disconnectSocket]);
  return null;
}
