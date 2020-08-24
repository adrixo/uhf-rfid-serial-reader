#!/usr/bin/node

const debug = require('debug')('serialport'),
    log   = console.log,
    serialport = require('serialport'),
    Frame = require('./Frame'),
    cmd = require('./Cmd.json'),
    FridgeModule_Firebase = require('./FridgeModule_Firebase');


var serialPath = '/dev/ttyUSB0';
log("Connecting to " + serialPath);

var serial = new serialport(serialPath, {
  baudRate: 115200
});

var fridge = null;
var nTagsInBuffer;
var verbose;
var currentMode;
// Inventory forces the 9010 to store in buffer
// "GettingBuffer" mode stops this process to ensure reading

/**********************************************************************************/
/********************************** Functions *************************************/
/**********************************************************************************/

async function setupFridge() {
  nTagsInBuffer = 0;
  verbose = true;
  currentMode = "Inventory";

  fridge = new FridgeModule_Firebase(type="tagsAssignation");
  await fridge.awaitForConnection();
}

// Classical sleep function
function sleep(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

//
async function resolveInventoryResponse(response) {
  // avoid printing constant reading, just print n of tags in buffer if this change

  if (!Frame.is_cmd_real_time_inventory(response)){

    const responseType = Frame.getFrameType(response);
    // 1. New tag in readers buffer
    if (responseType == cmd.cmd_inventory.hex && currentMode == "Inventory") {
      const prev = nTagsInBuffer;
      nTagsInBuffer = Frame.processInventoryResponse(response);
      if(prev != nTagsInBuffer)
        console.log("[DAEMON] Tags in buffer: " + nTagsInBuffer);

    // 2. Getting tags from readers buffer
    } else if (responseType == cmd.cmd_get_inventory_buffer.hex ||
               responseType == cmd.cmd_get_and_reset_inventory_buffer.hex) {
      const tag = Frame.getTagFromInventory(response);
      if (tag != null) {
        const hexTag = Frame.BufferToHexString(tag);
        const valid = await fridge.addTag_TagsDaemonVersion(hexTag);

        if(!valid) nTagsInBuffer--;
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
  const inventoryQuery = Frame.cmd_inventory();
  serial.write(inventoryQuery);
}

/**
 * make an inventory request and clears the buffer
 */
function getAndResetRequest() {
  const getAndResetQuery = Frame.cmd_get_and_reset_inventory_buffer();
  serial.write(getAndResetQuery);
}

/**
 * The inventory mode requires constant queries to store tags
 * each answer contain a field with the number of tags in the buffer
 */
async function startInventoryPetitions() {
  while(currentMode==="Inventory") {
    inventoryRequest();
    await sleep(100);
  }
}

/**********************************************************************************/
/**************************Behaviour on connection*********************************/
/**********************************************************************************/

serial.on('open', function () {
  log('Serial opened');
  serial.on('data', resolveInventoryResponse);
});

serial.on('error', function(err) {
  log(err.message);
  process.exit(1);
})

/**********************************************************************************/
/************************************ DAEMON **************************************/
/**********************************************************************************/

async function fridgeDaemon() {
  await setupFridge();
  const readTime = 10000;
  const checkTimeout = 5000;

  while(true) {
    // 1. Wait for the buffer to fill
    console.log("")
    console.log("[DAEMON] Reading tags for "+readTime/1000+"s")
    currentMode = "Inventory";
    startInventoryPetitions();
    await sleep(readTime);

    // 2. Process buffer and send to db
    currentMode = "GettingBuffer";
    await sleep(500); // Just random time to avoid serial collapse

    // TODO: Ensure buffer cleareance
    console.log("[DAEMON] Starting getAndResetRequest")
    getAndResetRequest();

    //TODO: carrera o timeout
    const processTime = Date.now();
    while ( nTagsInBuffer != fridge.tagBuffer.length &&
            processTime > (Date.now() - checkTimeout) ) {
      await sleep(20);
    }

    fridge.processBufferToTagsIdentificationDB();

    console.log("[DAEMON] Starting again");
  }
}

fridgeDaemon();
