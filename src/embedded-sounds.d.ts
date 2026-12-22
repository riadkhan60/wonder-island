/**
 * Made by scripts/build-standalone.tsx while it builds: every sound of the
 * game as a data address, by name. Only the plain-files build has it.
 */
declare module "embedded-sounds" {
  const sounds: Readonly<Record<string, string>>;
  export default sounds;
}
