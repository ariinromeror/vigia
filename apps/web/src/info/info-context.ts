import { useOutletContext } from 'react-router';
import type { AppInfo } from '@vigia/shared';

/** What InfoLayout reads once and hands to every topic. */
export interface InfoData {
  apps: AppInfo[] | null;
  failed: boolean;
  noData: boolean;
  retry: () => void;
}

export const useInfoData = () => useOutletContext<InfoData>();
