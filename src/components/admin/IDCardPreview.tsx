import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

interface IDCardPreviewProps {
  studentName: string;
  rollNumber: string;
  registrationNumber?: string;
  courseName?: string;
  photoUrl?: string;
  validUntil?: string;
}

const IDCardPreview = ({
  studentName,
  rollNumber,
  registrationNumber,
  courseName,
  photoUrl,
  validUntil,
}: IDCardPreviewProps) => {
  return (
    <div className="w-full max-w-[320px] aspect-[90/55] bg-background border-2 border-border rounded-lg overflow-hidden shadow-lg">
      {/* Header */}
      <div className="bg-primary h-[25%] flex flex-col items-center justify-center text-primary-foreground px-2">
        <span className="text-[8px] font-bold tracking-wide">NATIONAL COMPUTER TRAINING CENTER</span>
        <span className="text-[10px] font-bold mt-0.5">STUDENT IDENTITY CARD</span>
      </div>

      {/* Content */}
      <div className="flex p-2 h-[60%] gap-3">
        {/* Photo */}
        <div className="flex-shrink-0">
          <Avatar className="w-14 h-18 rounded-sm border-2 border-secondary">
            <AvatarImage src={photoUrl} alt={studentName} className="object-cover" />
            <AvatarFallback className="rounded-sm text-xs bg-muted">
              {studentName.charAt(0).toUpperCase()}
            </AvatarFallback>
          </Avatar>
        </div>

        {/* Details */}
        <div className="flex-1 min-w-0 space-y-0.5">
          <p className="text-[9px] font-bold text-primary truncate uppercase">
            {studentName}
          </p>
          <div className="space-y-0.5 text-[7px]">
            <p className="flex gap-1">
              <span className="font-semibold text-muted-foreground">Roll No:</span>
              <span className="font-mono">{rollNumber}</span>
            </p>
            {registrationNumber && (
              <p className="flex gap-1">
                <span className="font-semibold text-muted-foreground">Reg No:</span>
                <span className="font-mono">{registrationNumber}</span>
              </p>
            )}
            {courseName && (
              <p className="flex gap-1">
                <span className="font-semibold text-muted-foreground">Course:</span>
                <span className="truncate">{courseName}</span>
              </p>
            )}
            {validUntil && (
              <p className="flex gap-1">
                <span className="font-semibold text-muted-foreground">Valid:</span>
                <span>{validUntil}</span>
              </p>
            )}
          </div>
        </div>

        {/* QR Code placeholder */}
        <div className="flex-shrink-0 flex flex-col items-center">
          <div className="w-10 h-10 border border-primary bg-white flex items-center justify-center">
            <svg viewBox="0 0 24 24" className="w-8 h-8 text-primary/70">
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
      </div>

      {/* Footer */}
      <div className="bg-secondary h-[15%] flex items-center justify-center relative">
        <span className="text-[6px] text-secondary-foreground">
          If found, return to NCTC | support@nctc.edu
        </span>
        {/* Corner accents */}
        <div className="absolute left-0 bottom-0 w-0 h-0 border-l-[10px] border-l-primary border-t-[10px] border-t-transparent" />
        <div className="absolute right-0 bottom-0 w-0 h-0 border-r-[10px] border-r-primary border-t-[10px] border-t-transparent" />
      </div>
    </div>
  );
};

export default IDCardPreview;
