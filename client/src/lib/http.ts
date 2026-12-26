/* eslint-disable @typescript-eslint/no-explicit-any */
import envConfig from "@/config";
import { Role } from "@/constants/type";
import {
  decodeToken,
  getAccessTokenFromLocalStorage,
  normalizePath,
  removeTokensFromLocalStorage,
  setAccessTokenToLocalStorage,
  setRefreshTokenToLocalStorage,
} from "@/lib/utils";
import { LoginResType } from "@/schemaValidations/auth.schema";
import { redirect } from "next/navigation";

type CustomOptions = Omit<RequestInit, "method"> & {
  baseUrl?: string | undefined;
};

const ENTITY_ERROR_STATUS = 422;
const AUTHENTICATION_ERROR_STATUS = 401;

type ValidationErrorItem = {
  type: string;
  value: string;
  msg: string;
  path: string;
  location: string;
};

type EntityErrorPayload = {
  message: string;
  errors: {
    [key: string]: ValidationErrorItem;
  };
};

export class HttpError extends Error {
  status: number;
  payload: {
    message: string;
    [key: string]: any;
  };
  constructor({
    status,
    payload,
    message = "HTTP Error",
  }: {
    status: number;
    payload: any;
    message?: string;
  }) {
    super(message);
    this.status = status;
    this.payload = payload;
  }
}

export class EntityError extends HttpError {
  status: typeof ENTITY_ERROR_STATUS;
  payload: EntityErrorPayload;
  constructor({
    status,
    payload,
  }: {
    status: typeof ENTITY_ERROR_STATUS;
    payload: EntityErrorPayload;
  }) {
    super({ status, payload, message: "Entity error" });
    this.status = status;
    this.payload = payload;
  }

  getFormErrors() {
    const formattedErrors: Record<string, string> = {};

    if (this.payload.errors) {
      Object.entries(this.payload.errors).forEach(([field, error]) => {
        formattedErrors[field] = error.msg;
      });
    }

    return formattedErrors;
  }
}

let clientLogoutRequest: null | Promise<any> = null;
const isClient = typeof window !== "undefined";
const request = async <Response>(
  method: "GET" | "POST" | "PUT" | "DELETE",
  url: string,
  options?: CustomOptions | undefined
) => {
  let body: FormData | string | undefined = undefined;
  if (options?.body instanceof FormData) {
    body = options.body;
  } else if (options?.body) {
    body = JSON.stringify(options.body);
  }
  const baseHeaders: {
    [key: string]: string;
  } =
    body instanceof FormData
      ? {}
      : {
          "Content-Type": "application/json",
        };
  if (isClient) {
    const access_token = getAccessTokenFromLocalStorage();
    if (access_token) {
      baseHeaders.Authorization = `Bearer ${access_token}`;
    }
  }
  // Nếu không truyền baseUrl (hoặc baseUrl = undefined) thì lấy từ envConfig.NEXT_PUBLIC_API_ENDPOINT
  // Nếu truyền baseUrl thì lấy giá trị truyền vào, truyền vào '' thì đồng nghĩa với việc chúng ta gọi API đến Next.js Server

  const defaultApiBase =
    !isClient && process.env.INTERNAL_API_ENDPOINT
      ? process.env.INTERNAL_API_ENDPOINT
      : envConfig.NEXT_PUBLIC_API_ENDPOINT;

  const baseUrl =
    options?.baseUrl === undefined ? defaultApiBase : options.baseUrl;

  const fullUrl = `${baseUrl}/${normalizePath(url)}`;
  const res = await fetch(fullUrl, {
    ...options,
    headers: {
      ...baseHeaders,
      ...options?.headers,
    } as any,
    body,
    method,
  });
  const text = await res.text();
  let payload: Response = null as Response;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = { message: text } as unknown as Response;
    }
  }
  const data = {
    status: res.status,
    payload,
  };
  // Interceptor là nời chúng ta xử lý request và response trước khi trả về cho phía component
  if (!res.ok) {
    if (res.status === ENTITY_ERROR_STATUS) {
      throw new EntityError(
        data as {
          status: 422;
          payload: EntityErrorPayload;
        }
      );
    } else if (res.status === AUTHENTICATION_ERROR_STATUS) {
      if (isClient) {
        if (!clientLogoutRequest) {
          const currentToken = getAccessTokenFromLocalStorage();
          const currentRole = currentToken ? decodeToken(currentToken)?.role : undefined;
          const logoutEndpoint = currentRole === Role.Guest ? "/api/guest/auth/logout" : "/api/auth/logout";
          const localePrefix = location.pathname.match(/^\/(vi|en)(?=\/|$)/)?.[0] ?? "";
          const isCustomerPath = location.pathname.replace(/^\/(vi|en)(?=\/|$)/, "").startsWith("/customer");
          const loginUrl = `${localePrefix}${isCustomerPath ? "/customer/login" : "/login"}`;

          clientLogoutRequest = fetch(logoutEndpoint, {
            method: "POST",
            body: null, // Logout sẽ cho phép luôn luôn thành công
            headers: {
              ...baseHeaders,
            } as any,
          });
          try {
            await clientLogoutRequest;
          } catch (error) {
            console.error("Error when logging out", error);
          } finally {
            removeTokensFromLocalStorage();
            clientLogoutRequest = null;
            location.href = loginUrl;
          }
        } else {
          await clientLogoutRequest.catch(() => {});
        }
        throw new HttpError(data);
      } else {
        // Server-side 401: redirect to logout without leaking accessToken in URL
        redirect("/logout");
      }
    } else {
      throw new HttpError(data);
    }
  }
  // Đảm bảo logic dưới đây chỉ chạy ở phía client (browser)
  if (isClient) {
    const normalizeUrl = normalizePath(url);
    if (["api/auth/login", "api/guest/auth/login"].includes(normalizeUrl)) {
      const { access_token, refresh_token } = (payload as LoginResType).result;
      setAccessTokenToLocalStorage(access_token);
      setRefreshTokenToLocalStorage(refresh_token);
    } else if (
      ["api/auth/logout", "api/guest/auth/logout"].includes(normalizeUrl)
    ) {
      removeTokensFromLocalStorage();
    }
  }
  return data;
};

const http = {
  get<Response>(
    url: string,
    options?: Omit<CustomOptions, "body"> | undefined
  ) {
    return request<Response>("GET", url, options);
  },
  post<Response>(
    url: string,
    body: any,
    options?: Omit<CustomOptions, "body"> | undefined
  ) {
    return request<Response>("POST", url, { ...options, body });
  },
  put<Response>(
    url: string,
    body: any,
    options?: Omit<CustomOptions, "body"> | undefined
  ) {
    return request<Response>("PUT", url, { ...options, body });
  },
  delete<Response>(
    url: string,
    options?: Omit<CustomOptions, "body"> | undefined
  ) {
    return request<Response>("DELETE", url, { ...options });
  },
};

export default http;
