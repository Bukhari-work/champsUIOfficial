import type { Language } from "@/i18n/ui";

export interface AnnouncementContent {
  title: string;
  description: string;
  action?: {
    label: string;
    // Use an unprefixed site path for automatic localization, or an HTTPS URL.
    href: `/${string}` | `https://${string}`;
  };
}

export interface AnnouncementCampaign {
  // Keep this stable for edits; use a new ID for a different campaign.
  id: string;
  enabled: boolean;
  content: Record<Language, AnnouncementContent>;
}

// Change campaign content here; the dialog component and controller stay unchanged.
export const homeAnnouncement: AnnouncementCampaign = {
  id: "annual-report-2026",
  enabled: true,
  content: {
    en: {
      title: "CHAMPS-LPPKM UI Annual Report 2026",
      description:
        "Two decades of CHAMPS-LPPKM UI, and how our work in 2026 supported informed decision-making and improvements in healthcare.",
      action: {
        label: "Start reading",
        href: "/publications/annual-report-2026",
      },
    },
    id: {
      title: "Laporan Tahunan CHAMPS-LPPKM UI 2026",
      description:
        "Dua dekade CHAMPS-LPPKM UI, dan bagaimana kerja kami sepanjang 2026 mendukung pengambilan keputusan dan perbaikan pelayanan kesehatan.",
      action: {
        label: "Mulai membaca",
        href: "/publications/annual-report-2026",
      },
    },
  },
};
