{
  description = "Astro portfolio development tools";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixpkgs-unstable";
    # Official Bun binaries; nixpkgs updates Bun later. The commit is here so that Renovate can
    # update it apart from nixpkgs.
    nix-bun = {
      url = "github:x-ryoppippi/nix-bun/6a819c5545196f900cda75c0235b0c75b8ec7547";
      inputs.nixpkgs.follows = "nixpkgs";
    };
  };

  outputs =
    { nixpkgs, nix-bun, ... }:
    let
      systems = [
        "x86_64-linux"
        "aarch64-linux"
        "aarch64-darwin"
      ];
      forEachSystem = nixpkgs.lib.genAttrs systems;
      # Official binaries. Renovate updates each tag together with the sha256 below it.
      arbitreReleases = {
        x86_64-linux = {
          platform = "linux_amd64";
          tag = "v3.3.0";
          sha256 = "56bae65c472f5ab3ce72501dbd3d8fa335a78d7f2148f01c1de57de71f437c76";
        };
        aarch64-linux = {
          platform = "linux_arm64";
          tag = "v3.3.0";
          sha256 = "dde2ec0c77df98965b725c4d2a244210db5bbfb3035395019affb64f917344c4";
        };
        aarch64-darwin = {
          platform = "darwin_arm64";
          tag = "v3.3.0";
          sha256 = "1b3df942e12039887fdfc53af27da50b88769629afad7bb32287e235a58133f5";
        };
      };
    in
    {
      devShells = forEachSystem (
        system:
        let
          pkgs = import nixpkgs {
            inherit system;
            overlays = [
              nix-bun.overlays.default
              (final: _: {
                arbitre =
                  let
                    release = arbitreReleases.${system};
                    version = final.lib.removePrefix "v" release.tag;
                  in
                  final.stdenvNoCC.mkDerivation {
                    pname = "arbitre";
                    inherit version;
                    src = final.fetchurl {
                      url = "https://github.com/jdx/arbitre/releases/download/${release.tag}/arbitre_${version}_${release.platform}.tar.gz";
                      inherit (release) sha256;
                    };
                    sourceRoot = ".";
                    installPhase = "install -Dm755 arbitre $out/bin/arbitre";
                    meta.mainProgram = "arbitre";
                  };
              })
            ];
          };
          # The end-to-end tests run on this Chromium; @playwright/test is pinned to the same version.
          browsers = pkgs.playwright-driver.browsers.override {
            withFirefox = false;
            withWebkit = false;
            withFfmpeg = false;
          };
        in
        {
          default = pkgs.mkShell {
            packages = with pkgs; [
              bun
              nodejs
              git
              arbitre
              shellcheck
              nixfmt
              # pyftsubset cuts LINE Seed TW down to the characters the built pages use.
              (python3.withPackages (p: [
                p.fonttools
                p.brotli
              ]))
            ];
            env = {
              PLAYWRIGHT_BROWSERS_PATH = "${browsers}";
              PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS = "true";
            }
            # Native frontend dependencies need libstdc++ on non-NixOS Linux runners.
            // pkgs.lib.optionalAttrs pkgs.stdenv.hostPlatform.isLinux {
              LD_LIBRARY_PATH = pkgs.lib.makeLibraryPath [ pkgs.stdenv.cc.cc.lib ];
            };
          };
        }
      );
      formatter = forEachSystem (system: nixpkgs.legacyPackages.${system}.nixfmt);
    };
}
