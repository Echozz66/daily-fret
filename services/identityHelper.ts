/**
 * Typecheck stand-in for the generated Cursor identity helper.
 * The production server bundle resolves this import to cursor/identity.ts.
 */
export async function getIdentity(_request: unknown): Promise<{
  verified: boolean;
  kind?: "person" | "key";
}> {
  return { verified: false };
}
