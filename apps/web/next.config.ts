import type { NextConfig } from 'next';

const config: NextConfig = {
  transpilePackages: ['@clean-streets/contracts'],
  poweredByHeader: false,
};
export default config;
