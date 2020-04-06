#!/usr/bin/node

const debug = require('debug')('serialport'),
    log   = console.log,
    serialport = require('serialport'),
    Frame = require('./Frame'),
    readline = require('readline'),
    firebase = require('./ToFirebase');

var nReadedTags = 0;
var resolveMode = 'RealTime';
var serialPath = '/dev/ttyUSB0';
log("Connecting to " + serialPath);


var serial = new serialport(serialPath, {
  baudRate: 115200
});

var query = Frame.getVersionFrame();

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

//Simple interactive terminal
async function openInteractiveTerminal() {
  while(true) {
    const userCommand = await userInput();

    switch (userCommand) {
      case "reset":
      case "r":
        query = Frame.getResetFrame();
        break;
      case "version":
      case "v":
        query = Frame.getVersionFrame();
        break;

      case "mode":
        query = null;
        if (resolveMode == 'RealTime')
          resolveMode = 'PrintResponses';
        else if (resolveMode == 'PrintResponses')
          resolveMode = 'RealTime';
        console.log("mode changed to: " + resolveMode);
        break;

      case "getWorkingAntennaFrame":
        query = Frame.getWorkingAntennaFrame();
        break;
      case "setOutputPowerFrame":
        query = Frame.setOutputPowerFrame("0xa0"); // a0 04 00 76 48 9e
        break;
      case "getOutputPowerFrame":
        query = Frame.getOutputPowerFrame();
        break;
      case "getReaderTemperatureFrame":
        query = Frame.getReaderTemperatureFrame();
        break;
      case "readGPIOValueFrame":
        query = Frame.readGPIOValueFrame();
        break;
      case "getAntConnectionDetectorFrame":
        query = Frame.getAntConnectionDetectorFrame();
        break;
      case "getReaderIdentifierFrame":
        query = Frame.getReaderIdentifierFrame();
        break;
      case "getRfLinkProfileFrame":
        query = Frame.getRfLinkProfileFrame();
        break;
      case "getRfPortReturnLossFrame":
        query = Frame.getRfPortReturnLossFrame();
        break;
      case "t":
        query = Frame.cmd_real_time_inventory();
        break;
      default:
        log("Invalid command");
        query = null;
    }

    if(query != null)
      doQuery();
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
  log("parsing response: ", response);
  switch( resolveMode ){
    case 'PrintResponses':
      Frame.printFrameInfo(response);
      break;
    case 'RealTime':
      if (Frame.is_cmd_real_time_inventory(response)){
        tagId = Frame.getTagID(response);
        if (tagId != null) {
          console.log("tagToDatabse", tagId);
          firebase.tagToDatabse(Frame.hexString(tagId));
        }
      }
      break;
  }
}

// Makes a query via serial usb
function doQuery () {
  log("Writting: ", query)
  serial.write(query);
}

/**********************************************************************************/
/**************************Behaviour on connection*********************************/
/**********************************************************************************/
serial.on('open', function () {
  log('Connected');
  openInteractiveTerminal();
  serial.on('data', resolveResponse);
});

serial.on('error', function(err) {
  log('Error: ', err.message);
})
