
/*
HOST COMMAND:
| HEAD | LEN | ADDRESS | CMD | DATA | CHECK |
  0XA0    B      B        B     nB     B

RESPONSE PACKET:
| HEAD | LEN | ADDRESS | DATA | CHECK |
  0XA0    B      B        nB     B


ADDRESS: responde a 255-0xFF y a la propia
*/


class Packet {
  Packet () {
    this.head = 0xA0;
  }

  static getVersionPacket() {
    return [0xA0, 0x03, 0x00, 0x72, 0xEB];
  }
}

module.exports = Packet;
