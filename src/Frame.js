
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

class Frame {
  Frame () {
    this.head = 0xA0;
  }

  /********************************************************************/
  /***********************Auxiliary Functions**************************/
  /********************************************************************/

  // Converts a decimal number to string hex with format 0xNN
  static hex0x(num) {
    return (num < 10 ) ? '0x' + num : '0x' + num.toString(16);
  }

  // Converts a decimal number to hex
  static hex(num) {
    return (num < 10 ) ? '0' + num : num.toString(16);
  }

  // Converts [255, 255] into ffff
  static hexString(array) {
    return array.map(this.hex).join('');
  }

  // Returns frames lenght field
  static pLength(frame) {
    return frame.length - 2;
  }

  // Returns the length of the package parameters
  static frameParamLength(frame) {
    return frame.length - 5;
  }

  // Returns the frame parameters
  static getFrameParams(frame) {
    let params = frame.slice(4, frame.length-1);
    return params;
  }

  // Given a hexadecimal code, returns the associated json
  static getCmdByHex(hexCmd) {
    for(var auxCmd in cmd) {
      if(cmd[auxCmd].hex === this.hex0x(hexCmd))
        return cmd[auxCmd];
    }
  }

  // Calculates the checksum
  static checkSum(frame, startPos, finalPosition, verbose=false) {
    let chckSum = 0x00;

    for(let i = startPos; i < startPos + finalPosition; i++ ){
      chckSum += frame[i];
    }
    if(verbose) console.log("Despues del sumatorio: ", chckSum);

    chckSum = chckSum % 0x100;
    if(verbose) console.log("Despues de modulo: ", chckSum);

    chckSum = 0xFF-chckSum;
    if(verbose) console.log("Despues de and a nivel bit: ", chckSum);

    chckSum = chckSum + 1;
    if(verbose) console.log("CheckSum: ", this.hex0x(chckSum));

    return chckSum;
  }

  /********************************************************************/
  /***********************Frame generator functions********************/
  /********************************************************************/

  static getVersionFrame() {
    return [0xA0, 0x03, 0x00, cmd.cmd_get_firmware_version.hex, 0xEB];
  }

  /********************************************************************/
  /*****************************Others*********************************/
  /********************************************************************/
  static printFrameInfo(frame) {

    console.log();
    console.log("----------------------------------------");
    console.log("Unpacking ", frame);
    if(frame[0] != header)
      console.log("Invalid header!!");

    let correctSize;
    this.pLength(frame) === frame[1] ? correctSize = "Correct size: " : correctSize = "INCORRECT SIZE!: ";
    console.log(correctSize + frame[1] + " real: " + this.pLength(frame));
    console.log("Address: " + frame[2]);

    console.log(this.getCmdByHex(frame[3]));

    if(this.frameParamLength(frame) > 0) {
      console.log("Has Params:")
      console.log("  Number of Params: " + this.frameParamLength(frame));
      console.log("  Params: ", this.getFrameParams(frame));
    }
    else
      console.log("No params");

    const processedCheckSum = this.checkSum(frame, 0, frame.length-1);
    console.log("Check sum: " + this.hex0x(frame[frame.length-1]));
    if (processedCheckSum == frame[frame.length-1])
      console.log("  Is correct ");
    else
      console.log("  BAD CHECKSUM");
    console.log("  Processed check sum: ", this.hex0x(processedCheckSum));

    console.log("----------------------------------------");
    console.log();
  }
}

module.exports = Frame;
