import api from "./axios";


// ============================================================
// TYPES
// ============================================================

export interface UserData {
  id?: string;
  _id?: string;
  name?: string;
  email?: string;
  phone?: string;
  role?: string;
}


export interface AuthResponse {
  access_token: string;
  token_type?: string;
  user?: UserData;
}


export interface LoginPayload {
  email: string;
  password: string;
}


export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
}


// ============================================================
// LOGIN
// ============================================================

export async function loginUser(
  data: LoginPayload
): Promise<AuthResponse> {

  const email =
    data.email
      .trim()
      .toLowerCase();


  if (
    !email.endsWith(
      "@gmail.com"
    )
  ) {
    throw new Error(
      "Only @gmail.com email addresses are allowed."
    );
  }


  const response =
    await api.post<AuthResponse>(
      "/auth/login",
      {
        email,
        password:
          data.password,
      }
    );


  return response.data;
}


// ============================================================
// REGISTER
// ============================================================

export async function registerUser(
  data: RegisterPayload
): Promise<AuthResponse> {

  const name =
    data.name.trim();

  const email =
    data.email
      .trim()
      .toLowerCase();


  if (!name) {
    throw new Error(
      "Name is required."
    );
  }


  if (
    !email.endsWith(
      "@gmail.com"
    )
  ) {
    throw new Error(
      "Only @gmail.com email addresses are allowed."
    );
  }


  if (!data.password) {
    throw new Error(
      "Password is required."
    );
  }


  if (
    data.password.length <
    6
  ) {
    throw new Error(
      "Password must be at least 6 characters."
    );
  }


  const response =
    await api.post<AuthResponse>(
      "/auth/register",
      {
        name,
        email,
        password:
          data.password,
      }
    );


  return response.data;
}


// ============================================================
// GOOGLE LOGIN / CREATE ACCOUNT
// ============================================================

export async function googleLogin(
  credential: string
): Promise<AuthResponse> {

  if (!credential) {
    throw new Error(
      "Google credential is missing."
    );
  }


  const response =
    await api.post<AuthResponse>(
      "/auth/google",
      {
        credential,
      }
    );


  return response.data;
}


// ============================================================
// FORGOT PASSWORD
// ============================================================

export async function forgotPassword(
  email: string
) {

  const cleanEmail =
    email
      .trim()
      .toLowerCase();


  if (!cleanEmail) {
    throw new Error(
      "Email is required."
    );
  }


  if (
    !cleanEmail.endsWith(
      "@gmail.com"
    )
  ) {
    throw new Error(
      "Only @gmail.com email addresses are allowed."
    );
  }


  const response =
    await api.post(
      "/auth/forgot-password",
      {
        email:
          cleanEmail,
      }
    );


  return response.data;
}


// ============================================================
// RESET PASSWORD
// ============================================================

export async function resetPassword(
  token: string,
  password: string
) {

  if (!token) {
    throw new Error(
      "Reset token is required."
    );
  }


  if (!password) {
    throw new Error(
      "New password is required."
    );
  }


  if (
    password.length <
    6
  ) {
    throw new Error(
      "Password must be at least 6 characters."
    );
  }


  const response =
    await api.post(
      "/auth/reset-password",
      {
        token,
        password,
      }
    );


  return response.data;
}
