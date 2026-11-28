import Image from "next/image";
import Link from "next/link";
import styles from "./app-shell.module.css";
import wordmark from "./foodback-logo.svg";

export function FoodbackWordmark() {
  return (
    <Link href="/" aria-label="Foodback home" className={styles.brand}>
      <Image src={wordmark} alt="" width={152} height={35} loading="eager" unoptimized />
    </Link>
  );
}
