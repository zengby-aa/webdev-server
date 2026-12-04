export const courseworkSandbox = process.env.COURSEWORK_SANDBOX === "true";

export function verifyCourseworkDatabase(connectionString: string) {
  if (courseworkSandbox && new URL(connectionString).pathname !== "/kambaz_a6_sandbox") {
    throw new Error("COURSEWORK_SANDBOX requires the dedicated kambaz_a6_sandbox database");
  }
}
