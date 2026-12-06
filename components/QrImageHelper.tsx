import Image from 'next/image';

export function NextImageOrPlain({ src, alt }: { src: string; alt: string }) {
  return (
    <Image
      src={src}
      alt={alt}
      width={120}
      height={120}
      referrerPolicy="no-referrer"
      className="w-[120px] h-[120px] block"
    />
  );
}
