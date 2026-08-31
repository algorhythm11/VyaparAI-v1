import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";

import {
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  User,
} from "lucide-react";

import { useNavigate } from "react-router-dom";

import {
  googleLogin,
  registerUser,
} from "../../api/auth";

import { useAuth } from "../../context/AuthContext";


// ============================================================
// GOOGLE TYPES
// ============================================================

interface GoogleCredentialResponse {
  credential: string;
  select_by?: string;
}

interface GoogleInitializeConfig {
  client_id: string;
  callback: (
    response: GoogleCredentialResponse
  ) => void;
  auto_select?: boolean;
  cancel_on_tap_outside?: boolean;
}

interface GoogleButtonOptions {
  type?: "standard" | "icon";
  theme?: "outline" | "filled_blue" | "filled_black";
  size?: "small" | "medium" | "large";
  text?:
    | "signin_with"
    | "signup_with"
    | "continue_with"
    | "signin";
  shape?:
    | "rectangular"
    | "pill"
    | "circle"
    | "square";
  logo_alignment?: "left" | "center";
  width?: number | string;
}

interface GoogleIdApi {
  initialize: (
    config: GoogleInitializeConfig
  ) => void;

  renderButton: (
    parent: HTMLElement,
    options: GoogleButtonOptions
  ) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleIdApi;
      };
    };
  }
}


// ============================================================
// JWT
// ============================================================

interface TokenPayload {
  sub?: string;
  email?: string;
  name?: string;
  phone?: string;
  role?: string;
}

function decodeJwtPayload(
  token: string
): TokenPayload {

  try {

    const parts =
      token.split(".");

    if (
      parts.length !== 3
    ) {
      return {};
    }


    const base64 =
      parts[1]
        .replace(/-/g, "+")
        .replace(/_/g, "/");


    const padded =
      base64 +
      "=".repeat(
        (4 -
          (base64.length % 4)) %
          4
      );


    const json =
      decodeURIComponent(
        Array.prototype.map
          .call(
            atob(padded),
            (character: string) =>
              `%${(
                "00" +
                character
                  .charCodeAt(0)
                  .toString(16)
              ).slice(-2)}`
          )
          .join("")
      );


    return JSON.parse(
      json
    ) as TokenPayload;

  } catch {

    return {};

  }
}


// ============================================================
// AUTH USER
// ============================================================

function buildAuthUser(
  token: string,
  fallbackEmail = "",
  fallbackName = ""
) {

  const payload =
    decodeJwtPayload(
      token
    );


  return {

    id:
      String(
        payload.sub ??
          ""
      ),

    name:
      String(
        payload.name ??
          fallbackName ??
          ""
      ),

    email:
      String(
        payload.email ??
          fallbackEmail ??
          ""
      ),

    phone:
      String(
        payload.phone ??
          ""
      ),

    role:
      String(
        payload.role ??
          "user"
      ),

  };

}


// ============================================================
// PAGE
// ============================================================

export default function RegisterPage() {

  const navigate =
    useNavigate();

  const { login } =
    useAuth();


  // ==========================================================
  // STATE
  // ==========================================================

  const [name, setName] =
    useState("");

  const [email, setEmail] =
    useState("");

  const [password, setPassword] =
    useState("");

  const [confirmPassword, setConfirmPassword] =
    useState("");

  const [showPassword, setShowPassword] =
    useState(false);

  const [showConfirmPassword, setShowConfirmPassword] =
    useState(false);

  const [loading, setLoading] =
    useState(false);

  const [googleLoading, setGoogleLoading] =
    useState(false);

  const [error, setError] =
    useState("");


  // ==========================================================
  // GOOGLE
  // ==========================================================

  const googleButtonRef =
    useRef<HTMLDivElement>(
      null
    );

  const googleInitializedRef =
    useRef(false);


  // ==========================================================
  // GOOGLE REGISTER
  // ==========================================================

  const handleGoogleCredential =
    async (
      credential: string
    ) => {

      if (!credential) {

        setError(
          "Google authentication failed."
        );

        return;

      }


      try {

        setError("");

        setGoogleLoading(
          true
        );


        const response =
          await googleLogin(
            credential
          );


        /*
         * Do NOT use response.user.
         */

        const user =
          buildAuthUser(
            response.access_token
          );


        login(
          response.access_token,
          user
        );


        navigate(
          "/dashboard",
          {
            replace: true,
          }
        );

      } catch (
        err: any
      ) {

        console.error(
          "Google registration error:",
          err
        );


        const detail =
          err?.response?.data?.detail;


        if (
          typeof detail ===
          "string"
        ) {

          setError(
            detail
          );

        } else {

          setError(
            err?.message ||
              "Unable to create your account with Google."
          );

        }

      } finally {

        setGoogleLoading(
          false
        );

      }

    };


  // ==========================================================
  // GOOGLE INITIALIZATION
  // ==========================================================

  useEffect(() => {

    let mounted = true;


    const clientId =
      String(
        import.meta.env
          .VITE_GOOGLE_CLIENT_ID ||
          ""
      ).trim();


    if (!clientId) {

      console.warn(
        "VITE_GOOGLE_CLIENT_ID is not configured."
      );

      return () => {
        mounted = false;
      };

    }


    const initializeGoogle =
      () => {

        if (!mounted) {
          return;
        }


        const googleId =
          window.google
            ?.accounts
            ?.id;


        if (!googleId) {
          return;
        }


        if (
          googleInitializedRef.current
        ) {
          return;
        }


        googleInitializedRef.current =
          true;


        googleId.initialize({

          client_id:
            clientId,

          callback:
            (
              response
            ) => {

              if (
                response?.credential
              ) {

                void handleGoogleCredential(
                  response.credential
                );

              }

            },

          auto_select:
            false,

          cancel_on_tap_outside:
            true,

        });


        if (
          googleButtonRef.current
        ) {

          googleButtonRef.current.innerHTML =
            "";


          googleId.renderButton(
            googleButtonRef.current,
            {
              type: "standard",
              theme: "outline",
              size: "large",
              text: "signup_with",
              shape: "rectangular",
              logo_alignment: "left",
              width: 400,
            }
          );

        }

      };


    // Already loaded

    if (
      window.google
        ?.accounts
        ?.id
    ) {

      initializeGoogle();

      return () => {
        mounted = false;
      };

    }


    // Existing script

    const existingScript =
      document.querySelector(
        'script[src="https://accounts.google.com/gsi/client"]'
      );


    if (existingScript) {

      existingScript.addEventListener(
        "load",
        initializeGoogle,
        {
          once: true,
        }
      );

      return () => {
        mounted = false;
      };

    }


    // Add script

    const script =
      document.createElement(
        "script"
      );


    script.src =
      "https://accounts.google.com/gsi/client";

    script.async = true;

    script.defer = true;

    script.onload =
      initializeGoogle;


    script.onerror =
      () => {

        if (mounted) {

          setError(
            "Unable to load Google Sign-Up."
          );

        }

      };


    document.head.appendChild(
      script
    );


    return () => {
      mounted = false;
    };

  }, []);


  // ==========================================================
  // NORMAL REGISTER
  // ==========================================================

  const handleRegister =
    async (
      event: FormEvent<HTMLFormElement>
    ) => {

      event.preventDefault();

      setError("");


      const cleanName =
        name.trim();

      const cleanEmail =
        email
          .trim()
          .toLowerCase();


      // NAME

      if (!cleanName) {

        setError(
          "Please enter your full name."
        );

        return;

      }


      // EMAIL

      if (
        !cleanEmail.endsWith(
          "@gmail.com"
        )
      ) {

        setError(
          "Only @gmail.com email addresses are allowed."
        );

        return;

      }


      // PASSWORD

      if (
        password.length <
        6
      ) {

        setError(
          "Password must be at least 6 characters."
        );

        return;

      }


      // CONFIRM

      if (
        password !==
        confirmPassword
      ) {

        setError(
          "Passwords do not match."
        );

        return;

      }


      try {

        setLoading(
          true
        );


        const response =
          await registerUser({

            name:
              cleanName,

            email:
              cleanEmail,

            password,

          });


        /*
         * Do NOT use response.user.
         */

        const user =
          buildAuthUser(
            response.access_token,
            cleanEmail,
            cleanName
          );


        login(
          response.access_token,
          user
        );


        navigate(
          "/dashboard",
          {
            replace: true,
          }
        );

      } catch (
        err: any
      ) {

        console.error(
          "Register error:",
          err
        );


        const status =
          err?.response?.status;

        const detail =
          err?.response?.data?.detail;


        if (
          status === 409
        ) {

          setError(
            "An account with this email already exists."
          );

        } else if (
          status &&
          status >= 500
        ) {

          setError(
            "Server error. Please try again later."
          );

        } else {

          setError(
            typeof detail ===
              "string"
              ? detail
              : err?.message ||
                "Unable to create your account."
          );

        }

      } finally {

        setLoading(
          false
        );

      }

    };


  // ==========================================================
  // UI
  // ==========================================================

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--text)]">

      <div className="grid min-h-screen lg:grid-cols-2">


        {/* LEFT */}

        <div className="hidden flex-col justify-between bg-primary p-12 text-white lg:flex">

          <div>

            <div className="flex items-center gap-3">

              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/15 text-xl font-bold">
                V
              </div>

              <div>

                <h1 className="text-2xl font-bold">
                  VyaparAI
                </h1>

                <p className="text-sm text-white/70">
                  Business Operating System
                </p>

              </div>

            </div>

          </div>


          <div className="max-w-lg">

            <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10">

              <ShieldCheck
                size={30}
              />

            </div>


            <h2 className="text-4xl font-bold leading-tight">
              Start managing your business smarter.
            </h2>


            <p className="mt-5 text-lg leading-8 text-white/75">
              Create your VyaparAI account
              and manage inventory, billing,
              customers, suppliers and
              business insights from one
              intelligent platform.
            </p>

          </div>


          <p className="text-sm text-white/60">
            © 2026 VyaparAI
          </p>

        </div>



        {/* RIGHT */}

        <div className="flex items-center justify-center p-6 sm:p-10">

          <div className="w-full max-w-md">


            {/* MOBILE LOGO */}

            <div className="mb-8 lg:hidden">

              <div className="flex items-center gap-3">

                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary font-bold text-white">
                  V
                </div>

                <div>

                  <h1 className="text-xl font-bold text-primary">
                    VyaparAI
                  </h1>

                  <p className="text-xs text-text-secondary">
                    Business Operating System
                  </p>

                </div>

              </div>

            </div>


            {/* HEADING */}

            <h1 className="text-3xl font-bold">
              Create account
            </h1>


            <p className="mt-2 text-text-secondary">
              Create your VyaparAI account to get started.
            </p>


            {/* GOOGLE */}

            <div className="mt-6">

              <div
                ref={
                  googleButtonRef
                }
                className={`flex min-h-[44px] w-full justify-center ${
                  loading
                    ? "pointer-events-none opacity-60"
                    : ""
                }`}
              />

            </div>


            {/* DIVIDER */}

            <div className="my-6 flex items-center gap-4">

              <div className="h-px flex-1 bg-border" />

              <span className="text-xs text-text-secondary">
                OR
              </span>

              <div className="h-px flex-1 bg-border" />

            </div>


            {/* ERROR */}

            {error && (

              <div className="mb-5 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-400">
                {error}
              </div>

            )}


            {/* FORM */}

            <form
              onSubmit={
                handleRegister
              }
              className="space-y-5"
            >


              {/* NAME */}

              <div>

                <label className="mb-2 block text-sm font-medium">
                  Full name
                </label>


                <div className="relative">

                  <User
                    size={18}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary"
                  />


                  <input
                    type="text"
                    value={
                      name
                    }
                    onChange={(event) =>
                      setName(
                        event.target.value
                      )
                    }
                    placeholder="Enter full name"
                    autoComplete="name"
                    required
                    disabled={
                      loading ||
                      googleLoading
                    }
                    className="w-full rounded-xl border border-border bg-surface py-3 pl-10 pr-4 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                  />

                </div>

              </div>


              {/* EMAIL */}

              <div>

                <label className="mb-2 block text-sm font-medium">
                  Gmail address
                </label>


                <div className="relative">

                  <Mail
                    size={18}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary"
                  />


                  <input
                    type="email"
                    value={
                      email
                    }
                    onChange={(event) =>
                      setEmail(
                        event.target.value
                      )
                    }
                    placeholder="you@gmail.com"
                    autoComplete="email"
                    required
                    disabled={
                      loading ||
                      googleLoading
                    }
                    className="w-full rounded-xl border border-border bg-surface py-3 pl-10 pr-4 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                  />

                </div>

              </div>


              {/* PASSWORD */}

              <div>

                <label className="mb-2 block text-sm font-medium">
                  Password
                </label>


                <div className="relative">

                  <Lock
                    size={18}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary"
                  />


                  <input
                    type={
                      showPassword
                        ? "text"
                        : "password"
                    }
                    value={
                      password
                    }
                    onChange={(event) =>
                      setPassword(
                        event.target.value
                      )
                    }
                    placeholder="Enter password"
                    autoComplete="new-password"
                    required
                    disabled={
                      loading ||
                      googleLoading
                    }
                    className="w-full rounded-xl border border-border bg-surface py-3 pl-10 pr-11 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                  />


                  <button
                    type="button"
                    onClick={() =>
                      setShowPassword(
                        (value) =>
                          !value
                      )
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-text-secondary"
                  >

                    {showPassword ? (
                      <EyeOff
                        size={18}
                      />
                    ) : (
                      <Eye
                        size={18}
                      />
                    )}

                  </button>

                </div>

              </div>


              {/* CONFIRM PASSWORD */}

              <div>

                <label className="mb-2 block text-sm font-medium">
                  Confirm password
                </label>


                <div className="relative">

                  <Lock
                    size={18}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary"
                  />


                  <input
                    type={
                      showConfirmPassword
                        ? "text"
                        : "password"
                    }
                    value={
                      confirmPassword
                    }
                    onChange={(event) =>
                      setConfirmPassword(
                        event.target.value
                      )
                    }
                    placeholder="Confirm password"
                    autoComplete="new-password"
                    required
                    disabled={
                      loading ||
                      googleLoading
                    }
                    className="w-full rounded-xl border border-border bg-surface py-3 pl-10 pr-11 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                  />


                  <button
                    type="button"
                    onClick={() =>
                      setShowConfirmPassword(
                        (value) =>
                          !value
                      )
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-text-secondary"
                  >

                    {showConfirmPassword ? (
                      <EyeOff
                        size={18}
                      />
                    ) : (
                      <Eye
                        size={18}
                      />
                    )}

                  </button>

                </div>

              </div>


              {/* CREATE ACCOUNT */}

              <button
                type="submit"
                disabled={
                  loading ||
                  googleLoading
                }
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3.5 font-semibold text-white hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-60"
              >

                {loading
                  ? "Creating account..."
                  : "Create account"}

                {!loading && (
                  <ArrowRight
                    size={18}
                  />
                )}

              </button>

            </form>


            {/* LOGIN */}

            <p className="mt-8 text-center text-sm text-text-secondary">

              Already have an account?{" "}

              <button
                type="button"
                onClick={() =>
                  navigate(
                    "/login"
                  )
                }
                className="font-semibold text-primary hover:underline"
              >
                Sign in
              </button>

            </p>

          </div>

        </div>

      </div>

    </div>
  );
}