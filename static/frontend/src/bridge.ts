import { invoke } from "@forge/bridge";
export async function call<T extends object>(
  name: string,
  payload: Record<string, unknown> = {},
): Promise<T> {
  const result = await invoke<T>(name, payload);
  return "body" in result ? result.body : result;
}
