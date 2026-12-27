import { QRCodeSVG } from "qrcode.react";

interface QrSlotProps {
  value: string;
}

export function QrSlot({ value }: QrSlotProps) {
  return (
    <QRCodeSVG
      value={value}
      size={200}
      marginSize={4}
      title="채널 공유 QR 코드"
      className="rounded-lg border border-border"
    />
  );
}
