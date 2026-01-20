import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

export interface IDCardTemplateSettings {
  primaryColor: string;
  secondaryColor: string;
  headerText: string;
  footerText: string;
  logoUrl?: string;
  showPhoto: boolean;
  showQrCode: boolean;
  showFatherName: boolean;
  showDob: boolean;
  showPhone: boolean;
  showCourse: boolean;
  showValidity: boolean;
}

interface IDCardPreviewProps {
  studentName: string;
  rollNumber: string;
  registrationNumber?: string;
  fatherName?: string;
  dateOfBirth?: string;
  phone?: string;
  courseName?: string;
  photoUrl?: string;
  validUntil?: string;
  template?: IDCardTemplateSettings;
}

const defaultTemplate: IDCardTemplateSettings = {
  primaryColor: "#1e3a5f",
  secondaryColor: "#c9a227",
  headerText: "NATIONAL COMPUTER TRAINING CENTER",
  footerText: "If found, return to NCTC | nctcon6@gmail.com",
  showPhoto: true,
  showQrCode: true,
  showFatherName: true,
  showDob: true,
  showPhone: true,
  showCourse: true,
  showValidity: true,
};

const IDCardPreview = ({
  studentName,
  rollNumber,
  registrationNumber,
  fatherName,
  dateOfBirth,
  phone,
  courseName,
  photoUrl,
  validUntil,
  template = defaultTemplate,
}: IDCardPreviewProps) => {
  const t = { ...defaultTemplate, ...template };

  return (
    <div 
      className="w-full max-w-[320px] aspect-[90/55] bg-background border-2 border-border rounded-lg overflow-hidden shadow-lg"
    >
      {/* Header */}
      <div 
        className="h-[22%] flex flex-col items-center justify-center text-white px-2"
        style={{ backgroundColor: t.primaryColor }}
      >
        <span className="text-[7px] font-bold tracking-wide">{t.headerText}</span>
        <span className="text-[9px] font-bold mt-0.5">STUDENT IDENTITY CARD</span>
      </div>

      {/* Content */}
      <div className="flex p-1.5 h-[63%] gap-2">
        {/* Photo */}
        {t.showPhoto && (
          <div className="flex-shrink-0">
            <Avatar 
              className="w-12 h-16 rounded-sm border-2"
              style={{ borderColor: t.secondaryColor }}
            >
              <AvatarImage src={photoUrl} alt={studentName} className="object-cover" />
              <AvatarFallback className="rounded-sm text-xs bg-muted">
                {studentName.charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>
          </div>
        )}

        {/* Details */}
        <div className="flex-1 min-w-0 space-y-0.5 overflow-hidden">
          <p 
            className="text-[8px] font-bold truncate uppercase"
            style={{ color: t.primaryColor }}
          >
            {studentName}
          </p>
          <div className="space-y-[1px] text-[6px]">
            <p className="flex gap-1">
              <span className="font-semibold text-muted-foreground">Roll:</span>
              <span className="font-mono">{rollNumber}</span>
            </p>
            {registrationNumber && (
              <p className="flex gap-1">
                <span className="font-semibold text-muted-foreground">Reg:</span>
                <span className="font-mono truncate">{registrationNumber}</span>
              </p>
            )}
            {t.showFatherName && fatherName && (
              <p className="flex gap-1">
                <span className="font-semibold text-muted-foreground">F/N:</span>
                <span className="truncate">{fatherName}</span>
              </p>
            )}
            {t.showDob && dateOfBirth && (
              <p className="flex gap-1">
                <span className="font-semibold text-muted-foreground">DOB:</span>
                <span>{dateOfBirth}</span>
              </p>
            )}
            {t.showPhone && phone && (
              <p className="flex gap-1">
                <span className="font-semibold text-muted-foreground">Ph:</span>
                <span>{phone}</span>
              </p>
            )}
            {t.showCourse && courseName && (
              <p className="flex gap-1">
                <span className="font-semibold text-muted-foreground">Course:</span>
                <span className="truncate">{courseName}</span>
              </p>
            )}
            {t.showValidity && validUntil && (
              <p className="flex gap-1">
                <span className="font-semibold text-muted-foreground">Valid:</span>
                <span>{validUntil}</span>
              </p>
            )}
          </div>
        </div>

        {/* QR Code placeholder */}
        {t.showQrCode && (
          <div className="flex-shrink-0 flex flex-col items-center">
            <div 
              className="w-9 h-9 border bg-white flex items-center justify-center"
              style={{ borderColor: t.primaryColor }}
            >
              <svg viewBox="0 0 24 24" style={{ color: t.primaryColor }} className="w-7 h-7 opacity-70">
                <rect x="2" y="2" width="6" height="6" fill="currentColor" />
                <rect x="10" y="2" width="2" height="2" fill="currentColor" />
                <rect x="14" y="2" width="2" height="2" fill="currentColor" />
                <rect x="16" y="2" width="6" height="6" fill="currentColor" />
                <rect x="2" y="10" width="2" height="2" fill="currentColor" />
                <rect x="6" y="10" width="2" height="2" fill="currentColor" />
                <rect x="10" y="10" width="4" height="4" fill="currentColor" />
                <rect x="16" y="10" width="2" height="2" fill="currentColor" />
                <rect x="20" y="10" width="2" height="2" fill="currentColor" />
                <rect x="2" y="16" width="6" height="6" fill="currentColor" />
                <rect x="10" y="16" width="2" height="2" fill="currentColor" />
                <rect x="14" y="18" width="2" height="2" fill="currentColor" />
                <rect x="18" y="16" width="2" height="2" fill="currentColor" />
                <rect x="20" y="20" width="2" height="2" fill="currentColor" />
              </svg>
            </div>
            <span className="text-[5px] text-muted-foreground mt-0.5">Scan to verify</span>
          </div>
        )}
      </div>

      {/* Footer */}
      <div 
        className="h-[15%] flex items-center justify-center relative text-white"
        style={{ backgroundColor: t.secondaryColor }}
      >
        <span className="text-[5px]">{t.footerText}</span>
        {/* Corner accents */}
        <div 
          className="absolute left-0 bottom-0 w-0 h-0 border-t-[8px] border-t-transparent"
          style={{ borderLeftWidth: "8px", borderLeftColor: t.primaryColor }}
        />
        <div 
          className="absolute right-0 bottom-0 w-0 h-0 border-t-[8px] border-t-transparent"
          style={{ borderRightWidth: "8px", borderRightColor: t.primaryColor }}
        />
      </div>
    </div>
  );
};

export default IDCardPreview;
