export {};

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (options: {
            client_id: string;
            callback: (response: GoogleCredentialResponse) => void;
          }) => void;

          renderButton: (
            parent: HTMLElement,
            options: {
              theme?: string;
              size?: string;
              width?: number | string;
              text?: string;
              shape?: string;
              logo_alignment?: string;
            }
          ) => void;

          prompt: () => void;
        };
      };
    };
  }

  interface GoogleCredentialResponse {
    credential: string;
    select_by?: string;
    clientId?: string;
  }
}