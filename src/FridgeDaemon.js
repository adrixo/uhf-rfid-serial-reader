#!/usr/bin/node
/**
* @module FridgeDaemon
* @description Script que despliega el daemon encargado del control del frigorífico.
* Se suscribe a la base de datos para acceder a las colecciones necesarias mediante la clase FridgeModule_Firebase.
^ Realiza la comunicación via puerto serie con el lector RFID mediante la clase Frame, del que obtiene la situación
* del interior del frigorífio y actualiza su estado en la base de datos.
*/
const debug = require('debug')('serialport'),
    log   = console.log,
    serialport = require('serialport'),
    Frame = require('./Frame'),
    cmd = require('./Cmd.json'),
    FridgeModule_Firebase = require('./FridgeModule_Firebase');


/**
* Direccíon del puerto de comunicación
* @type {string}
*/
var serialPath = '/dev/ttyUSB0';
log("Connecting to " + serialPath);

/**
* Puerto de comunicación serie
* @type {Serialport}
*/
var serial = new serialport(serialPath, {
  baudRate: 115200
});

/**
* Frigorífico, instancia de la clase FridgeModule_Firebase
* @type {FridgeModule_Firebase}
*/
var fridge = null;
/**
* Número de tags en el buffer
* @type number
*/
var nTagsInBuffer;
/**
* Flag de mensajes de debug
* @type boolean
*/
var verbose;
/**
* Tipo de comunicación con el lector
* @type {string}
*/
var currentMode;
// Inventory forces the 9010 to store in buffer
// "GettingBuffer" mode stops this process to ensure reading

/**********************************************************************************/
/********************************** Functions *************************************/
/**********************************************************************************/

/**
* Instancia el frigorífico, en fridge, y espera a que se conecte a la base de datos.
*/
async function setupFridge() {
  nTagsInBuffer = 0;
  verbose = true;
  currentMode = "Inventory";

  fridge = new FridgeModule_Firebase();
  await fridge.awaitForConnection();
}

// Classical sleep function
function sleep(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Resuelve una trama de inventario enviada por el lector.
 * @param {buffer} response Respuesta del lector
 */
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
        const valid = await fridge.addTag(hexTag);

        if(!valid) nTagsInBuffer--;
      }

    }
  }
}

/**
 * Hace una petición por el puerto serie al lector
 * @param {frame} query Frame a enviar al lector
 */
function doQuery (query) {
  if(verbose) log("Writting: ", query);

  serial.write(query);
}

/**
 * make a default inventory request
 */
function inventoryRequest() {
  const inventoryQuery = Frame.cmd_inventory();
  serial.write(inventoryQuery);
}

/**
 * make a default inventory request that reset the readers' buffer
 */
function getAndResetRequest() {
  const getAndResetQuery = Frame.cmd_get_and_reset_inventory_buffer();
  serial.write(getAndResetQuery);
}

/**
 * Makes continuous inventory petitions to the reader.
 * The inventory mode requires constant queries to store tags
 * each answer contain a field with the number of tags in the buffer.
 * Stops when current mode changes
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

/**
 * Establece el comportamiento cuando se abre la conección con el puerto serie
 */
serial.on('open', function () {
  log('Serial opened');
  serial.on('data', resolveInventoryResponse);
});

/**
 * Establece el comportamiento cuando se abre la conección con el puerto serie
 */
serial.on('error', function(err) {
  log(err.message);
  process.exit(1);
})

/**********************************************************************************/
/************************************ DAEMON **************************************/
/**********************************************************************************/

/**
 * Función principal del daemon, se encarga de llamar a setupFridge y, periodicamente,
 * realizar peticiones de inventario al lector, hasta que, pasado el tiempo estipulado por
 * la configuración global, envía los datos a base de datos a través del objeto fridge.
 */
async function fridgeDaemon() {
  await setupFridge();

  while(true) {
    // 1. Wait for the buffer to fill
    console.log("")
    console.log("[DAEMON] Reading for "+fridge.getFridgeUpdateThreshold()+"s")
    currentMode = "Inventory";
    startInventoryPetitions();
    await sleep(fridge.getFridgeUpdateThreshold());

    // 2. Process buffer and send to db
    currentMode = "GettingBuffer";
    await sleep(500); // Just random time to avoid serial collapse

    // TODO: Ensure buffer cleareance
    console.log("[DAEMON] Starting getAndResetRequest")
    getAndResetRequest();

    //TODO: carrera o timeout
    const processTime = Date.now();
    const checkTimeout = fridge.getFridgeUpdateThreshold();
    while ( nTagsInBuffer != fridge.tagBuffer.length &&
            processTime > (Date.now() - checkTimeout) ) {
      await sleep(20);
    }

    fridge.processBufferToDB();

    console.log("[DAEMON] Starting again");
  }
}

fridgeDaemon();
