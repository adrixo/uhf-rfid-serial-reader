/*
 Actually, this code could be reduced a bit by restructuring the functions structure
 removing redundancy, some frames require different structure or 0x00 at the end
 For reasons of availability, practicality and time, not all functions have been tested.
 (Apparently some are only available to a few readers of this type)
 */

/*
RS-232 Configurations:
1 start bit
8 data bits
1 stop bit
no even odd check
- Default baud rate 115200, can be set to 38400


HOST COMMAND:
| HEAD | LEN | ADDRESS | CMD | DATA | CHECK |
  0XA0    B      B        B     nB     B

RESPONSE PACKET:
| HEAD | LEN | ADDRESS | DATA | CHECK |
  0XA0    B      B        nB     B



ADDRESS: responde a 255-0xFF y a la propia
*/
const cmd = require('./Cmd.json');

const header = 0xA0;
const address = 0x00;
const defaultLen = 0x03;

function hexStringToDecimal(hexString) {
  return Buffer.from( hexString.split('x')[1], 'hex' )[0];
}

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

  // Converts <buffer [255, 255]> into ffff
  static BufferToHexString(buffer) {
    return this.hexString([...buffer]);
  }

  // converts "0x72" into 114
  static hexStringToDecimal(hexString) {
    return parseInt(hexString);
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

  // Adds the checkSum to the end of a frame without it
  static addCheckSum(frame) {
    try {
      const frameLen = frame.length;
      var checkSum = this.checkSum(frame, 0, frameLen);
      frame.push(checkSum);

      return frame;
    } catch (error) {
      console.log(error);
    }
  }

  /********************************************************************/
  /***********************Frame generator functions********************/
  /********************************************************************/


  static getResetFrame() {
    try {
      var frame = [header, defaultLen, address, parseInt(cmd.cmd_reset.hex)]
      frame = this.addCheckSum(frame);
      return frame;
    } catch (error){
      console.log(error);
    }
  }

  static getVersionFrame() {
    try {
      var frame = [header, defaultLen, address, parseInt(cmd.cmd_get_firmware_version.hex)]
      frame = this.addCheckSum(frame);
      return frame;
    } catch (error){
      console.log(error);
    }
  }

  static getWorkingAntennaFrame() {
    try {
      var frame = [header, defaultLen, address, parseInt(cmd.cmd_get_work_antenna.hex)];
      frame = this.addCheckSum(frame);
      return frame;
    } catch (error){
      console.log(error);
    }
  }

  static setOutputPowerFrame(power) {
    try {
      var frame = [header, defaultLen+1, address, parseInt(cmd.cmd_set_output_power.hex), parseInt(power)];
      frame = this.addCheckSum(frame);
      return frame;
    } catch (error){
      console.log(error);
    }
  }

  static getOutputPowerFrame() {
    try {
      var frame = [header, defaultLen, address, parseInt(cmd.cmd_get_output_power.hex)];
      frame = this.addCheckSum(frame);
      return frame;
    } catch (error){
      console.log(error);
    }
  }

  static getFrequencyRegionFrame() {
    try {
      var frame = [header, defaultLen, address, parseInt(cmd.cmd_get_frequency_region.hex)];
      frame = this.addCheckSum(frame);
      return frame;
    } catch (error){
      console.log(error);
    }
  }

  static getReaderTemperatureFrame() {
    try {
      var frame = [header, defaultLen, address, parseInt(cmd.cmd_get_reader_temperature.hex)];
      frame = this.addCheckSum(frame);
      return frame;
    } catch (error){
      console.log(error);
    }
  }

  static readGPIOValueFrame() {
    try {
      var frame = [header, defaultLen, address, parseInt(cmd.cmd_read_gpio_value.hex)];
      frame = this.addCheckSum(frame);
      return frame;
    } catch (error){
      console.log(error);
    }
  }

  static getAntConnectionDetectorFrame() {
    try {
      var frame = [header, defaultLen, address, parseInt(cmd.cmd_get_ant_connection_detector.hex)];
      frame = this.addCheckSum(frame);
      return frame;
    } catch (error){
      console.log(error);
    }
  }

  static getReaderIdentifierFrame() {
    try {
      var frame = [header, defaultLen, address, parseInt(cmd.cmd_get_reader_identifier.hex)];
      frame = this.addCheckSum(frame);
      return frame;
    } catch (error){
      console.log(error);
    }
  }

  static getRfLinkProfileFrame() {
    try {
      var frame = [header, defaultLen, address, parseInt(cmd.cmd_get_rf_link_profile.hex)];
      frame = this.addCheckSum(frame);
      return frame;
    } catch (error){
      console.log(error);
    }
  }

  static getRfPortReturnLossFrame() {
    try {
      var frame = [header, defaultLen, address, parseInt(cmd.cmd_get_rf_port_return_loss.hex)];
      frame = this.addCheckSum(frame);
      return frame;
    } catch (error){
      console.log(error);
    }
  }

  /**
   * can have a second parameter, repeat, current 0x00
   */
  static cmd_inventory(repeat=0x00) {
    try {
      var frame = [header, defaultLen+1, address, parseInt(cmd.cmd_inventory.hex), repeat];
      frame = this.addCheckSum(frame);
      return frame;
    } catch (error){
      console.log(error);
    }
  }

  static cmd_read() {
    try {
      var frame = [header, defaultLen+1, address, parseInt(cmd.cmd_read.hex), 0x00];
      frame = this.addCheckSum(frame);
      return frame;
    } catch (error){
      console.log(error);
    }
  }

  static cmd_write() {
    try {
      var frame = [header, defaultLen+1, address, parseInt(cmd.cmd_write.hex), 0x00];
      frame = this.addCheckSum(frame);
      return frame;
    } catch (error){
      console.log(error);
    }
  }

  static cmd_lock() {
    try {
      var frame = [header, defaultLen+1, address, parseInt(cmd.cmd_lock.hex), 0x00];
      frame = this.addCheckSum(frame);
      return frame;
    } catch (error){
      console.log(error);
    }
  }

  static cmd_kill() {
    try {
      var frame = [header, defaultLen+1, address, parseInt(cmd.cmd_kill.hex), 0x00];
      frame = this.addCheckSum(frame);
      return frame;
    } catch (error){
      console.log(error);
    }
  }

  static cmd_real_time_inventory() {
    try {
      var frame = [header, defaultLen+1, address, parseInt(cmd.cmd_real_time_inventory.hex), 0x00];
      frame = this.addCheckSum(frame);
      return frame;
    } catch (error){
      console.log(error);
    }
  }

  // Indicates whether or not it is real time frame
  static is_cmd_real_time_inventory(frame) {
    try {
      if (frame[3] == parseInt(cmd.cmd_real_time_inventory.hex)){
        return true;
      } else {
        return false;
      }

    } catch (error){
      console.log(error);
    }
  }

  /**
   * 
   */
  static cmd_iso18000_6b_inventory() {
    try {
      var frame = [header, defaultLen+1, address, parseInt(cmd.cmd_iso18000_6b_inventory.hex)];
      frame = this.addCheckSum(frame);
      return frame;
    } catch (error){
      console.log(error);
    }
  }

  static cmd_iso18000_6b_read() {
    try {
      var frame = [header, defaultLen+1, address, parseInt(cmd.cmd_iso18000_6b_read.hex)];
      frame = this.addCheckSum(frame);
      return frame;
    } catch (error){
      console.log(error);
    }
  }
  
  static cmd_iso18000_6b_write() {
    try {
      var frame = [header, defaultLen+1, address, parseInt(cmd.cmd_iso18000_6b_write.hex)];
      frame = this.addCheckSum(frame);
      return frame;
    } catch (error){
      console.log(error);
    }
  }

  static cmd_iso18000_6b_lock() {
    try {
      var frame = [header, defaultLen+1, address, parseInt(cmd.cmd_iso18000_6b_lock.hex)];
      frame = this.addCheckSum(frame);
      return frame;
    } catch (error){
      console.log(error);
    }
  }

  static cmd_iso18000_6b_query_lock() {
    try {
      var frame = [header, defaultLen+1, address, parseInt(cmd.cmd_iso18000_6b_query_lock.hex)];
      frame = this.addCheckSum(frame);
      return frame;
    } catch (error){
      console.log(error);
    }
  }


  /**
   * 
   */
  static cmd_get_inventory_buffer() {
    try {
      var frame = [header, defaultLen+1, address, parseInt(cmd.cmd_get_inventory_buffer.hex), 0x00];
      frame = this.addCheckSum(frame);
      return frame;
    } catch (error){
      console.log(error);
    }
  }

  static cmd_get_and_reset_inventory_buffer() {
    try {
      var frame = [header, defaultLen+1, address, parseInt(cmd.cmd_get_and_reset_inventory_buffer.hex), 0x00];
      frame = this.addCheckSum(frame);
      return frame;
    } catch (error){
      console.log(error);
    }
  }

  static cmd_get_inventory_buffer_tag_count() {
    try {
      var frame = [header, defaultLen+1, address, parseInt(cmd.cmd_get_inventory_buffer_tag_count.hex), 0x00];
      frame = this.addCheckSum(frame);
      return frame;
    } catch (error){
      console.log(error);
    }
  }

  static cmd_reset_inventory_buffer() {
    try {
      var frame = [header, defaultLen+1, address, parseInt(cmd.cmd_reset_inventory_buffer.hex), 0x00];
      frame = this.addCheckSum(frame);
      return frame;
    } catch (error){
      console.log(error);
    }
  }

  //** */
  static custom() {
    try {
      var frame = [header, defaultLen+1, address, parseInt(cmd.cmd_iso18000_6b_inventory.hex), 0x00];
      frame = this.addCheckSum(frame);
      return frame;
    } catch (error){
      console.log(error);
    }
  }

  /********************************************************************/
  /*****************************Others*********************************/
  /********************************************************************/

  /**
   * returns the 4th field of the frame: command type
   */
  static getFrameType(frame) {
    try {
      return frame[3];
    } catch (err) {
      console.log(err)
      return null;
    }
  }

  /**
   * 
   */
  static getRealTimeTagID(frame) {
    try {
      if (frame[3] != cmd.cmd_real_time_inventory.hex)
        return null;

      let tag = [];

      return frame.slice(5, frame.length-2);
    } catch (error){
      console.log(error);
    }
  }

  /**
   * 
   */
  static processInventoryResponse(frame) {
    try {
      if (frame[3] != cmd.cmd_inventory.hex)
        return null;

      return frame[6];
    } catch (error){
      console.log(error);
    }
  }

  /**
   * Get tags from inventory tag
   * The 6th field is the number of tags in the buffer
   * The 7th field is the DataLen
   * The n-3 field is the RSSI
   * The n-2 field is the FreqAnt
   * The n-1 field is the invCount
   * The n field is the crc
   */
  static getTagFromInventory(frame) {
    try {
      if (frame[3] != cmd.cmd_get_inventory_buffer.hex &&
          frame[3] != cmd.cmd_get_and_reset_inventory_buffer.hex)
        return null;

      // checks if is empty
      if (frame.length < 14)
        return null;

      return frame.slice(7, frame.length-6);
      
    } catch (error){
      console.log(error);
    }
  }
  
  /**
   * 
   */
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

  // Just the same but printed only once and JSONs are stringified
  static printFrameInfoV2(frame) {

    var txtToPrint = "\n----------------------------------------";
    txtToPrint += "\nUnpacking " + JSON.stringify(frame);
    if(frame[0] != header)
      txtToPrint += "\nInvalid header!!";

    let correctSize;
    this.pLength(frame) === frame[1] ? correctSize = "Correct size: " : correctSize = "INCORRECT SIZE!: ";
    txtToPrint += "\n" + correctSize + frame[1] + " real: " + this.pLength(frame);
    txtToPrint += "\n Address: " + frame[2];

    txtToPrint += "\n" + JSON.stringify(this.getCmdByHex(frame[3]));

    if(this.frameParamLength(frame) > 0) {
      txtToPrint += "\nHas Params:";
      txtToPrint += "\n  Number of Params: " + this.frameParamLength(frame);
      txtToPrint += "\n  Params: " + JSON.stringify(this.getFrameParams(frame));
    }
    else
      txtToPrint += "\nNo params";

    const processedCheckSum = this.checkSum(frame, 0, frame.length-1);
    txtToPrint += "\nCheck sum: " + this.hex0x(frame[frame.length-1]);
    if (processedCheckSum == frame[frame.length-1])
      txtToPrint += "\n  Is correct ";
    else
      txtToPrint += "\n  BAD CHECKSUM";
    txtToPrint += "\n  Processed check sum: " + JSON.stringify(this.hex0x(processedCheckSum));

    txtToPrint += "\n----------------------------------------\n";
    console.log(txtToPrint);
  }
}

module.exports = Frame;
