import Image from "next/image";

import {
  coverArtStyle,
  coverTitleStyle,
  desktopCoverArtStyle,
  desktopHeroCoverLinkStyle,
  heroCoverLinkStyle,
} from "../lib/obra-style-utils";

type ObraHeroCoverProps = {
  isDesktop: boolean;
  capa: string;
  capaOtimizada: boolean;
  iniciais: string;
};

export default function ObraHeroCover({
  isDesktop,
  capa,
  capaOtimizada,
  iniciais,
}: ObraHeroCoverProps) {
  return (
    <div
      style={isDesktop ? desktopHeroCoverLinkStyle : heroCoverLinkStyle}
      data-obra-responsive="cover-link"
    >
      <div
        style={isDesktop ? desktopCoverArtStyle : coverArtStyle}
        data-obra-responsive="cover"
        aria-hidden="true"
      >
        {capa ? (
          <Image
            src={capa}
            alt=""
            fill
            sizes="(min-width: 1300px) 650px, (min-width: 1024px) 50vw, 100vw"
            preload
            unoptimized={!capaOtimizada}
            style={{
              objectFit: "cover",
              objectPosition: isDesktop ? "center" : "center top",
            }}
          />
        ) : (
          <strong style={coverTitleStyle}>{iniciais}</strong>
        )}
      </div>
    </div>
  );
}
