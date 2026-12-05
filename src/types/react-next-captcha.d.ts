// react-next-captcha ships without TypeScript types. Only the functions the app uses are declared here.
declare module "react-next-captcha" {
  export function createCaptcha(
    options: { size?: number; noise?: number; ignoreChars?: string; charPreset?: string; color?: boolean; background?: string },
    customSalt: string,
  ): { data: string; text: string; hash: string };

  export function checkCaptcha(text: string, hash: string): { success: boolean; message?: string };
}
