import type { Language } from "../i18n/ui";
import type { ReportSection } from "../data/annualReports";

// A publication with this kind of key gets the annual report page, not the usual one.
export function annualReportYear(translationKey: string): string | undefined {
  return translationKey.match(/^annual-report-(\d{4})$/)?.[1];
}

export interface ReportPlace {
  page: number;
  // The last page before the next section of the same or a higher level.
  end: number;
  title: string;
  level: number;
}

// Every section in page order, however deep it sits in the contents.
export function reportPlaces(
  sections: ReportSection[],
  lang: Language,
  end: number,
  level = 0,
): ReportPlace[] {
  return sections.flatMap((section, index) => {
    const last = (sections[index + 1]?.page ?? end + 1) - 1;
    return [
      { page: section.page, end: last, title: section.title[lang], level },
      ...reportPlaces(section.parts ?? [], lang, last, level + 1),
    ];
  });
}
