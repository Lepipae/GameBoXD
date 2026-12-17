import { memo } from 'react';
import { assetUrl } from '../utils/basePath';

export const Footer = memo(function Footer() {
  return (
    <footer className="main-footer">
      <p>Proyecto realizado para el IES Virgen de la Paloma</p>
      <div className="footer-social">
        <a
          className="social"
          href="https://www.palomafp.org/"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Web del IES Virgen de la Paloma"
        >
          <img src={assetUrl('/img/escuela.svg')} alt="" />
        </a>
        <a
          className="social"
          href="https://github.com/Lepipae/GameBoXD"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Repositorio de GameBoXD en GitHub"
        >
          <img src={assetUrl('/img/github.svg')} alt="" />
        </a>
      </div>
    </footer>
  );
});
