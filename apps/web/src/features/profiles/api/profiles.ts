import type { ProfileCard } from '#shared/api/contract.ts';
import { request } from '#shared/api/http.ts';

export const profileKeys = { list: ['profiles'] as const };

export const listProfiles = () => request<ProfileCard[]>('/profiles');
