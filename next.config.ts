import { execSync } from 'node:child_process';
import type { NextConfig } from 'next';

/**
 * The commit this build was made from, for /api/health: a live check can then
 * confirm which release is running. From the build environment when the
 * deploy sets it, else from git in the checkout; never a secret.
 */
function buildCommit(): string {
  const fromEnv =
    process.env.BUILD_COMMIT ??
    process.env.SOURCE_COMMIT ??
    process.env.GIT_COMMIT ??
    process.env.COMMIT_SHA;
  if (fromEnv && /^[0-9a-f]{7,40}$/i.test(fromEnv)) return fromEnv;
  try {
    return execSync('git rev-parse HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
  } catch {
    return '';
  }
}

const nextConfig: NextConfig = {
  output: 'standalone',
  env: { BUILD_COMMIT: buildCommit() },
};

export default nextConfig;
