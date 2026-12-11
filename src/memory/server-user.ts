import { DEFAULT_USER_ID } from "./service";

export async function getServerUserId(): Promise<string> {
  return DEFAULT_USER_ID;
}
