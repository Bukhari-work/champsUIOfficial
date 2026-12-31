import type { Language } from "@/i18n/ui";

export interface ReportSection {
  // The page of the PDF, counted from the cover. Printed numbers can differ.
  page: number;
  title: Record<Language, string>;
  parts?: ReportSection[];
}

export interface AnnualReport {
  contents: ReportSection[];
  // Sections shown on the report's page, each with the photograph on its first page.
  // `photoFrom` is where that photograph starts, when it is not at the top.
  highlights: { page: number; photoFrom?: string }[];
}

// One entry per year. The titles are the report's own, in both languages.
export const annualReports: Record<string, AnnualReport> = {
  2026: {
    highlights: [
      { page: 7, photoFrom: "20%" },
      { page: 13 },
      { page: 23 },
      { page: 29 },
      { page: 37 },
      { page: 47 },
      { page: 51 },
      { page: 59 },
    ],
    contents: [
      { page: 2, title: { en: "Publication Credits", id: "Tim Penyusun" } },
      {
        page: 3,
        title: { en: "Message from the Director", id: "Sambutan Direktur" },
      },
      { page: 5, title: { en: "Abbreviations", id: "Daftar Singkatan" } },
      {
        page: 7,
        title: {
          en: "CHAMPS-LPPKM UI in Numbers",
          id: "CHAMPS-LPPKM UI dalam Angka",
        },
      },
      {
        page: 10,
        title: { en: "About CHAMPS-LPPKM UI", id: "Profil CHAMPS-LPPKM UI" },
      },
      {
        page: 11,
        title: { en: "2026 Portfolio", id: "Portofolio 2026" },
        parts: [
          {
            page: 13,
            title: {
              en: "Health insurance and access to medicines",
              id: "Jaminan kesehatan dan akses obat",
            },
            parts: [
              {
                page: 15,
                title: {
                  en: "Quality and cost control in JKN",
                  id: "Kendali mutu dan biaya JKN",
                },
              },
              {
                page: 19,
                title: {
                  en: "Access to essential medicines",
                  id: "Akses obat esensial",
                },
              },
            ],
          },
          {
            page: 23,
            title: {
              en: "From Local Data to Health Action Plans",
              id: "Dari Data Daerah ke Rencana Kerja Kesehatan",
            },
            parts: [
              {
                page: 25,
                title: {
                  en: "Local health planning",
                  id: "Perencanaan kesehatan daerah",
                },
              },
            ],
          },
          {
            page: 29,
            title: {
              en: "Teamwork, Ethics, and Law in Hospitals",
              id: "Kerja Tim, Etik, dan Hukum di Rumah Sakit",
            },
            parts: [
              {
                page: 31,
                title: {
                  en: "Hospital workplace culture",
                  id: "Budaya kerja rumah sakit",
                },
              },
              {
                page: 35,
                title: {
                  en: "Hospital ethics and law",
                  id: "Etik dan hukum rumah sakit",
                },
              },
            ],
          },
          {
            page: 37,
            title: {
              en: "From Training to Everyday Practice",
              id: "Dari Pelatihan ke Praktik Pelayanan",
            },
            parts: [
              {
                page: 39,
                title: {
                  en: "Immunization training evaluation",
                  id: "Evaluasi pelatihan imunisasi",
                },
              },
              {
                page: 43,
                title: {
                  en: "Pasukan Putih home visits",
                  id: "Kunjungan rumah Pasukan Putih",
                },
              },
            ],
          },
          {
            page: 47,
            title: {
              en: "Workforce Planning at the Ministry of Transmigration",
              id: "Perencanaan SDM Kementerian Transmigrasi",
            },
            parts: [
              {
                page: 49,
                title: {
                  en: "Workforce Planning Roadmap 2026–2029",
                  id: "Peta Jalan Perencanaan SDM 2026–2029",
                },
              },
            ],
          },
          {
            page: 51,
            title: {
              en: "Local Policies in Practice",
              id: "Kebijakan Daerah dalam Praktik",
            },
            parts: [
              {
                page: 53,
                title: {
                  en: "Health service reform in Jakarta",
                  id: "Transformasi layanan di Jakarta",
                },
              },
              {
                page: 55,
                title: {
                  en: "Public hospital oversight",
                  id: "Pengawasan rumah sakit daerah",
                },
              },
            ],
          },
          {
            page: 59,
            title: {
              en: "Staff and Patient Experiences and Patient Safety",
              id: "Pengalaman Pasien dan Staf serta Keselamatan Pasien",
            },
            parts: [
              {
                page: 61,
                title: { en: "Employee satisfaction", id: "Kepuasan pegawai" },
              },
              {
                page: 63,
                title: {
                  en: "Patient safety culture",
                  id: "Budaya keselamatan pasien",
                },
              },
              {
                page: 65,
                title: {
                  en: "Patient and family satisfaction",
                  id: "Kepuasan pasien dan keluarga",
                },
              },
            ],
          },
        ],
      },
      {
        page: 71,
        title: { en: "From Findings to Action", id: "Dari Temuan ke Tindakan" },
      },
      { page: 75, title: { en: "Our Partners", id: "Mitra Kerja" } },
      { page: 79, title: { en: "Our People", id: "Sumber Daya Manusia" } },
      {
        page: 85,
        title: { en: "What We Learned in 2026", id: "Pembelajaran 2026" },
      },
      {
        page: 89,
        title: { en: "Connect with Us", id: "Bangun Jejaring Bersama Kami" },
      },
    ],
  },
};
