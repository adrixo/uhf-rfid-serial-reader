
/*
HOST COMMAND:
| HEAD | LEN | ADDRESS | CMD | DATA | CHECK |
  0XA0    B      B        B     nB     B

RESPONSE PACKET:
| HEAD | LEN | ADDRESS | DATA | CHECK |
  0XA0    B      B        nB     B



ADDRESS: responde a 255-0xFF y a la propia
*/
const cmd = require('./Cmd.json');

const header = "0xA0";

class Packet {
  Packet () {
    this.head = 0xA0;
  }

  /**
   * Converts a decimal number to string hex with format 0xNN
   */
  static hex0x(num) {
    return (num < 10 ) ? '0x' + num : '0x' + num.toString(16);
  }

  /**
   * Converts a decimal number to hex
   */
  static hex(num) {
    return (num < 10 ) ? '0' + num : num.toString(16);
  }

  /**
   * Converts [255, 255] into ffff
   */
  static hexString(array) {
    return array.map(this.hex).join('');
  }

  static pLength(packet) {
    return packet.length - 2;
  }

  static packetParamLength(packet) {
    return packet.length - 5;
  }

  static getPacketParams(packet) {
    let params = packet.slice(4, packet.length-1);
    return params;
  }

  static getCmdByHex(hexCmd) {
    for(var auxCmd in cmd) {
      if(cmd[auxCmd].hex === this.hex0x(hexCmd))
        return cmd[auxCmd];
    }
  }

  static checkSum(packet, startPos, finalPosition) {
    let chckSum = 0x00;
    for(let i = startPos; i < startPos + finalPosition; i++ ){
      chckSum += packet[i];
    }
    //console.log("Despues sumatorio", chckSum);
    chckSum = chckSum % 0x100;
    //console.log("Despues modulo", chckSum);
    chckSum = 0xFF-chckSum;
    //console.log("Despues And", chckSum);
    chckSum = chckSum + 1;
    //console.log("CheckSum", this.hex0x(chckSum));
    return chckSum;
  }

  static getVersionPacket() {
    return [0xA0, 0x03, 0x00, cmd.cmd_get_firmware_version.hex, 0xEB];
  }

  static printPacketInfo(packet) {
    let correctSize;

    console.log();
    console.log("----------------------------------------");
    console.log("Unpacking ", packet);
    if(packet[0] != header)
      console.log("Invalid header!!");

    this.pLength(packet) === packet[1] ? correctSize = "Correct size: " : correctSize = "INCORRECT SIZE!: ";
    console.log(correctSize + packet[1] + " real: " + this.pLength(packet));
    console.log("Address: " + packet[2]);

    console.log(this.getCmdByHex(packet[3]));

    if(this.packetParamLength(packet) > 0) {
      console.log("Has Params:")
      console.log("  Number of Params: " + this.packetParamLength(packet));
      console.log("  Params: ", this.getPacketParams(packet));
    }
    else
      console.log("No params");

    const processedCheckSum = this.checkSum(packet, 0, packet.length-1);
    console.log("Check sum: " + this.hex0x(packet[packet.length-1]));
    if (processedCheckSum == packet[packet.length-1])
      console.log("  Is correct ");
    else
      console.log("  BAD CHECKSUM");
    console.log("  Processed check sum: ", this.hex0x(processedCheckSum));

    console.log("----------------------------------------");
    console.log();
  }

}

module.exports = Packet;
