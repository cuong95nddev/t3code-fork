import { type SVGProps, useId } from "react";

/** Tern's icon without its tile. The box fits the chevron's height, as a letter's cap height. */
export function TernMark(props: SVGProps<SVGSVGElement>) {
  const fade = useId();
  return (
    <svg {...props} viewBox="160 333 679 372" xmlns="http://www.w3.org/2000/svg">
      <linearGradient id={fade} gradientUnits="userSpaceOnUse" x1="170" x2="460" y1="0" y2="0">
        <stop offset="0" stopColor="currentColor" stopOpacity="0" />
        <stop offset="1" stopColor="currentColor" />
      </linearGradient>
      <path
        d="M270 374H439a13 13 0 0 1 0 27H270ZM160 438H487L513 473H160ZM200 549H515L494 577H200ZM310 624H453L435 649H310Z"
        fill={`url(#${fade})`}
      />
      <path
        d="M447 333H536L676 519L528 705H440L592 519ZM662 606H839L797 669H618Z"
        fill="currentColor"
      />
    </svg>
  );
}
