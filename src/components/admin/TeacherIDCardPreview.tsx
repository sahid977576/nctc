import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

export interface TeacherIDCardTemplateSettings {
  primaryColor: string;
  secondaryColor: string;
  headerText: string;
  footerText: string;
  logoUrl?: string;
  showPhoto: boolean;
  showQrCode: boolean;
  showBarcode: boolean;
  showPhone: boolean;
  showEmail: boolean;
  showDesignation: boolean;
  showValidity: boolean;
}

interface TeacherIDCardPreviewProps {
  teacherName: string;
  employeeId: string;
  designation?: string;
  email?: string;
  phone?: string;
  photoUrl?: string;
  validFrom?: string;
  validUntil?: string;
  template?: TeacherIDCardTemplateSettings;
}

const defaultTemplate: TeacherIDCardTemplateSettings = {
  primaryColor: "#1e3a5f",
  secondaryColor: "#c9a227",
  headerText: "NATIONAL COMPUTER TRAINING CENTER",
  footerText: "Authorized Faculty Member | nctcon6@gmail.com",
  showPhoto: true,
  showQrCode: true,
  showBarcode: true,
  showPhone: true,
  showEmail: true,
  showDesignation: true,
  showValidity: true,
};

const TeacherIDCardPreview = ({
  teacherName,
  employeeId,
  designation = "Faculty",
  email,
  phone,
  photoUrl,
  validFrom,
  validUntil,
  template = defaultTemplate,
}: TeacherIDCardPreviewProps) => {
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
        <span className="text-[9px] font-bold mt-0.5">FACULTY IDENTITY CARD</span>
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
              <AvatarImage src={photoUrl} alt={teacherName} className="object-cover" />
              <AvatarFallback className="rounded-sm text-xs bg-muted">
                {teacherName.charAt(0).toUpperCase()}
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
            {teacherName}
          </p>
          <div className="space-y-[1px] text-[6px]">
            <p className="flex gap-1">
              <span className="font-semibold text-muted-foreground">ID:</span>
              <span className="font-mono">{employeeId}</span>
            </p>
            {t.showDesignation && designation && (
              <p className="flex gap-1">
                <span className="font-semibold text-muted-foreground">Designation:</span>
                <span className="truncate">{designation}</span>
              </p>
            )}
            {t.showEmail && email && (
              <p className="flex gap-1">
                <span className="font-semibold text-muted-foreground">Email:</span>
                <span className="truncate">{email}</span>
              </p>
            )}
            {t.showPhone && phone && (
              <p className="flex gap-1">
                <span className="font-semibold text-muted-foreground">Ph:</span>
                <span>{phone}</span>
              </p>
            )}
            {t.showValidity && (validFrom || validUntil) && (
              <p className="flex gap-1">
                <span className="font-semibold text-muted-foreground">Valid:</span>
                <span>{validFrom} - {validUntil}</span>
              </p>
            )}
          </div>
        </div>

        {/* QR Code and Barcode placeholder */}
        <div className="flex-shrink-0 flex flex-col items-center gap-1">
          {t.showQrCode && (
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
          )}
          {t.showBarcode && (
            <div className="w-10 h-3 flex items-center justify-center gap-[1px]">
              {[1, 2, 1, 3, 1, 2, 1, 2, 3, 1, 2, 1].map((width, i) => (
                <div 
                  key={i}
                  className="h-full"
                  style={{ 
                    width: `${width}px`, 
                    backgroundColor: i % 2 === 0 ? t.primaryColor : 'transparent' 
                  }}
                />
              ))}
            </div>
          )}
          <span className="text-[4px] text-muted-foreground">Scan to verify</span>
        </div>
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

export default TeacherIDCardPreview;
