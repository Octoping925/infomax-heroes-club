declare module "seek-bzip" {
  interface SeekBzipOutputStream {
    writeByte(value: number): void;
  }

  interface SeekBzipModule {
    decode(source: Buffer, output: SeekBzipOutputStream): void;
  }

  const seekBzip: SeekBzipModule;
  export default seekBzip;
}
