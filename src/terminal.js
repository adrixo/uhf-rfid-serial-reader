#!/usr/bin/node

const { fail } = require('assert');
const { getFrameType, cmd_get_and_reset_inventory_buffer } = require('./Frame');

const debug = require('debug')('serialport'),
    log   = console.log,
    serialport = require('serialport'),
    Frame = require('./Frame'),
    cmd = require('./Cmd.json'),
    readline = require('readline'),
    FridgeModule_Firebase = require('./FridgeModule_Firebase');


var serialPath = '/dev/ttyUSB0';
log("Connecting to " + serialPath);

var serial = new serialport(serialPath, {
  baudRate: 115200
});

var fridge = new FridgeModule_Firebase();

var resolveMode = 'RealTime';
var nReadedTags = 0;
var nTagsInBuffer = 0;
var verbose = true;

/**********************************************************************************/
/********************************Functions*****************************************/
/**********************************************************************************/
const terminalText = ">> "
function userInput() {
  const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
  });

  return new Promise(resolve => rl.question(terminalText, ans => {
      rl.close();
      resolve(ans);
  }));
}

/**
 * Simple interactive terminal
 */
async function openInteractiveTerminal() {
  while(true) {
    const userCommand = await userInput();

    const query = switchInput(userCommand);

    if(query != null)
      doQuery(query);
  }
}

/**
 * /**
 * Simple interactive terminal
 */
function switchInput(userCommand) {
  try {
    switch (userCommand) {
      /**
       * Comandos de control
       */
      case "reset":
      case "r":
        return Frame.getResetFrame();
      case "version":
      case "v":
        return Frame.getVersionFrame();

      case "mode":
        if (resolveMode == 'Inventory')
          resolveMode = 'PrintResponses';
        else if (resolveMode == 'PrintResponses')
          resolveMode = 'RealTime';
        else if (resolveMode == 'RealTime'){
          resolveMode = 'Inventory';
          startInventoryPetitions();
        }
        console.log("mode changed to: " + resolveMode);
        return null;

      /**
       * Gestion del objeto frigorífico
       */
      case "products":
        fridge.showProducts();
        return null;
      case "fridge":
        fridge.showFridge();
        return null;
      case "buffer":
        fridge.processBufferToDB();
        return null;

      /**
       * Peticiones a uhf reader
       */
      case "getWorkingAntennaFrame":
        return Frame.getWorkingAntennaFrame();
      case "setOutputPowerFrame":
        return Frame.setOutputPowerFrame("0xa0"); // a0 04 00 76 48 9e
      case "getOutputPowerFrame":
        return Frame.getOutputPowerFrame();
      case "getReaderTemperatureFrame":
        return Frame.getReaderTemperatureFrame();
      case "readGPIOValueFrame":
        return Frame.readGPIOValueFrame();
      case "getAntConnectionDetectorFrame":
        return Frame.getAntConnectionDetectorFrame();
      case "getReaderIdentifierFrame":
        return Frame.getReaderIdentifierFrame();
      case "getRfLinkProfileFrame":
        return Frame.getRfLinkProfileFrame();
      case "getRfPortReturnLossFrame":
        return Frame.getRfPortReturnLossFrame();

      case "read":
        return Frame.cmd_read();
      case "write":
        return Frame.cmd_write();
      case "lock":
        return Frame.cmd_lock();
      case "kill":
        return Frame.cmd_kill();
                
      case "6b_inventory":
        return Frame.cmd_iso18000_6b_inventory();
      case "6b_read":
        return Frame.cmd_iso18000_6b_read();
      case "6b_write":
        return Frame.cmd_iso18000_6b_write();
      case "6b_lock":
        return Frame.cmd_iso18000_6b_lock();
      case "6b_query_lock":
        return Frame.cmd_iso18000_6b_query_lock();

      case "cmd_get_inventory_buffer":
      case "gib":
        return Frame.cmd_get_inventory_buffer();
      case "get_and_reset_inventory_buffer":
      case "g":
        return Frame.cmd_get_and_reset_inventory_buffer();
      case "cmd_get_inventory_buffer_tag_count":
      case "gic":
        return Frame.cmd_get_inventory_buffer_tag_count();
      case "cmd_reset_inventory_buffer":
        return Frame.cmd_reset_inventory_buffer();
        
      /**
       * Modos
       */
      case "t":
      case "real_time_inventory":
        return Frame.cmd_real_time_inventory();
      case "i":
      case "inventory":
        return Frame.cmd_inventory();

      case "c":
      case "custom":
        return Frame.custom();
      default:
        log("Invalid command");
        return null;
    }
  } catch (err) {
    console.log(err);
  }
}

// Classical sleep function
function sleep(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

// Resolves the response
function resolveResponse(response) {
  //if(verbose) log("parsing response: ", response);

  switch( resolveMode ){
    case 'PrintResponses':
      Frame.printFrameInfoV2(response);
      break;

    case 'RealTime':
      if (Frame.is_cmd_real_time_inventory(response)){
        tagId = Frame.getRealTimeTagID(response);

        if (tagId != null) {
          log("rawTagToDatabse", tagId);
          //fridge.rawTagToDatabse(Frame.hexString(tagId));
        }
      }
      break;

    case 'Inventory':
      resolveInventoryResponse(response)
      break;

    default:
      log("Invalid mode...");
  }
}

function resolveInventoryResponse(response) {
  // This mode requires constant cmd_inventory to store tags in buffer
  // avoid printing constant reading, just print n of tags in buffer if this change
  if (!Frame.is_cmd_real_time_inventory(response)){

    const responseType = Frame.getFrameType(response);
    // 1. 
    if (responseType == cmd.cmd_inventory.hex) {
      const prev = nTagsInBuffer;
      nTagsInBuffer = Frame.processInventoryResponse(response);
      if(prev != nTagsInBuffer)
        console.log("Tags in buffer: " + nTagsInBuffer);

    // 2.
    } else if (responseType == cmd.cmd_get_inventory_buffer.hex ||
               responseType == cmd.cmd_get_and_reset_inventory_buffer.hex) {
      // Try to obtain the tags ID
      const tag = Frame.getTagFromInventory(response);
      if (tag != null) {
        const hexTag = Frame.BufferToHexString(tag);
        fridge.addTag(hexTag);
      }
    }
  }
}

// Makes a query via serial usb
function doQuery (query) {
  if(verbose) log("Writting: ", query);

  serial.write(query);
}

/**
 * make an inventory request
 */
function inventoryRequest() {
  const inRe = Frame.cmd_inventory();
  serial.write(inRe);
}

/**
 * The inventory mode requires constant queries to store tags
 * each answer contain a field with the number of tags in the buffer
 */
async function startInventoryPetitions() {
  while(resolveMode==="Inventory") {
    inventoryRequest();
    await sleep(100);
  }
}

/**********************************************************************************/
/**************************Behaviour on connection*********************************/
/**********************************************************************************/

serial.on('open', function () {
  log('Serial opened');
  openInteractiveTerminal();
  serial.on('data', resolveResponse);
});

serial.on('error', function(err) {
  log(err.message);
  process.exit(1);
})
