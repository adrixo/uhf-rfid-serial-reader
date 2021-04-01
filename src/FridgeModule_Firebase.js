
const admin = require('firebase-admin');
const firebase = require("firebase");

const configFile = '../../config.json'
let config = {firebaseAdmin:null}
try {
  config = require(configFile);
} catch(error) {
  console.log('Loading configuration error: ', error);
  return;
}

const fridgeConfig = config.fridge;

admin.initializeApp({
  credential: admin.credential.cert(config.firebaseAdmin)
});
let db = admin.firestore();

/**
 * Esta clase es la encargada de la carga del frigorífico,
 * gestiona y procesa el flujo de información con la base de datos.
 * Haciendo uso de firebase.
 */
class FridgeModule_Firebase {

  /**
   * El constructor declara los arrays de las colecciones, las variables de referencia a estas
   * y se suscribe.
   */
  constructor(type="fridge") {
    console.log("Fridge module load type: ", type)
    this.configurations = undefined;
    this.configRealtimeUnsub = undefined;

    this.products = [];
    this.productsRealtimeUnsub = undefined;

    this.fridge = undefined;
    this.fridgeRealtimeUnsub = undefined;

    this.tagBuffer = [];

    this.debugProducts = false;
    this.debugTags = true;

    this.subscribeToGlobalConfigurations();
    this.subscribeToProducts();
    this.subscribeToFridge();
  }

  /**
   * Devuelve una promesa que no se resuelve hasta que todas las colecciones
   * de la base de datos han sido cargadas.
   * @return {promise} Promesa de conexión a base de datos
   */
  awaitForConnection() {
    return new Promise( async (resolve, reject) => {
      let connected = false;
      while(!connected) {
        if (this.configurations != undefined &&
            this.products != undefined &&
            this.fridge != undefined)
          connected = true;

        await this.sleep(50);
      }
      resolve(connected)
    });
  }

  /*****************/
  /**Configuration */
  /*****************/
  /**
   * Se suscribe al documento de configuración global de frigoríficos
   */
  subscribeToGlobalConfigurations() {
    try {
      let self = this;

      if(this.configRealtimeUnsub != undefined){
        this.configRealtimeUnsub();
        this.configurations = undefined;
      }
      this.configurations = db.collection('configurations').doc('global')
      .onSnapshot(function (res) {
        self.configurations = res.data();
      });
    } catch (err) {
      console.log(err);
    }
  }

  /**
   * Devuelve el tiempo de actualización de frigoríficos en ms
   * @return {number} fridgeUpdateThreshold
   */
  getFridgeUpdateThreshold() {
    try {
      return this.configurations.fridgeUpdateThreshold*1000;
    } catch(err) {
      console.log(err);
    }
  }

  /**
   * Devuelve el tiempo de comprobación de tags en el buffer en ms
   * @return {number} bufferTagCheckTimeout
   */
  getBufferTagCheckTimeout() {
    try {
      return this.configurations.bufferTagCheckTimeout*1000;
    } catch(err) {
      console.log(err);
    }
  }

  /***********/
  /**Fridges */
  /***********/
  showFridge() {
    console.log(this.fridge);
  }

  /**
   * Se suscribe la colección de frigoríficos
   */
  subscribeToFridge() {
    try {
      console.log("[FRIDGE] Loading fridge " + fridgeConfig.id)
      let self = this;

      if(this.fridgeRealtimeUnsub != undefined){
        this.fridgeRealtimeUnsub();
        this.fridge = undefined;
      }
      this.fridgeRealtimeUnsub = db.collection('fridges').doc(fridgeConfig.id)
      .onSnapshot(function (res) {
        self.fridge = res.data();
        // console.log("Loaded fridge " + fridgeConfig.id);
      });
    } catch (err) {
      console.log(err);
    }
  }

  /***********/
  /**Products */
  /***********/
  showProducts() {
    console.log(this.products);
  }

  /**
   * Se suscribe la colección de productos
   */
  subscribeToProducts() {
    if(this.productsRealtimeUnsub != undefined){
      this.productsRealtimeUnsub();
      this.products = [];
    }
    this.productsRealtimeUnsub = db.collection('products')
    .onSnapshot( snapshot => {

      snapshot.docChanges().forEach( change => {

        const productDoc = change.doc;
        let product = productDoc.data();
        product.id = productDoc.id;

        switch (change.type) {
          case "added":
            if(this.debugProducts) console.log("[DEBUG_PRODUCTS] Product added", product);
            this.products.push(product);
            break;

          case "modified":
            if(this.debugProducts) console.log("[DEBUG_PRODUCTS] Product modified", product);
            this.products.forEach((product, i) => {
              if (product.id == val.id) {
                this.products[i] = { ...val };
                return;
              }
            });
            break;

          case "removed":
            if(this.debugProducts) console.log("[DEBUG_PRODUCTS] Product removed", product);
            this.products.forEach((product, i) => {
              if(product.id == val.id) {
                this.products.splice(i, 1);
                return;
              }
            });
            break;
        }
      })
    })
  }

  /**
   * Returns the products Json
   */
  getProductById(id) {
    for(var i = 0; i < this.products.length; i++){
      if (this.products[i].id == id) {
        return {...this.products[i]};
      }
    }
    return null;
  }

  showTagBuffer() {
    console.log(this.tagBuffer);
  }

  /**
   * Clears the tag's buffer
   */
  clearTagBuffer() {
    this.tagBuffer = [];
  }

  /**
   * Adds a tag to the tag buffer,
   * a buffered tag must contain:
   *  tag: hexadecimal tag
   *  lastReadTime: timestamp
   *  productId: product id registered
   * @param {tag} tag tag identificado
   * @returns {promise} promesa de ack
   */
  async addTag(tag) {
    return new Promise( async (resolve, reject) => {
      let exists = false;
      const self = this;

      this.tagBuffer.forEach(t => {
        if(t==tag){
          exists = true;
        }
      });

      if(!exists) {
        await db.collection("tags").doc(tag)
        .get().then(function(doc) {
            if (doc.exists) {

              const tagRegister = doc.data();
              let bufferedTag = {
                tag: tag,
                lastReadTime: Date.now(),
                productId: tagRegister.productId,
              }

              self.tagBuffer.push(bufferedTag);
              if(self.debugTags) console.log("[BUFFER] Tag added to buffer: " + tag);
              resolve(true);

            } else {
              if(self.debugTags) console.log("[BUFFER] The tag has no associated product, it must be registered: " + tag);
              resolve(false);
            }
        }).catch(function(error) {
            console.log("Error getting document:", error);
            resolve(false);
        });
      } else {
        if(this.debugTags) console.log("[BUFFER] Repeated tag")
        resolve(false);
      }
    });
  }

  /**
   * Adds a tag to the tag buffer,
   * a buffered tag must contain:
   *  tag: hexadecimal tag
   *  lastReadTime: timestamp
   *  productId: product id registered
   *
   * This version, proposed to tag identification and asignation,
   * doesnt discriminate between registered and unregistered tags.
   * Its purpose is to buffer all the tags in the TagsDaemon
   * @param {tag} tag tag identificado
   * @returns {promise} promesa de ack
   */
  async addTag_TagsDaemonVersion(tag) {
    return new Promise( async (resolve, reject) => {
      let exists = false;
      const self = this;

      this.tagBuffer.forEach(t => {
        if(t==tag){
          exists = true;
        }
      });

      if(!exists) {
        await db.collection("tags").doc(tag)
        .get().then(function(doc) {
            if (doc.exists) {

              const tagRegister = doc.data();
              let bufferedTag = {
                tag: tag,
                lastReadTime: Date.now(),
                productId: tagRegister.productId,
              }

              self.tagBuffer.push(bufferedTag);
              if(self.debugTags) console.log("[BUFFER] Tag added to buffer: " + tag);
              resolve(true);

            } else {
              let bufferedTag = {
                tag: tag,
                lastReadTime: Date.now(),
                productId: null,
              }
              self.tagBuffer.push(bufferedTag);
              if(self.debugTags) console.log("[BUFFER] The tag has no associated product, it will be registered: " + tag);
              resolve(true);
            }
        }).catch(function(error) {
            console.log("Error getting document:", error);
            resolve(false);
        });
      } else {
        if(this.debugTags) console.log("[BUFFER] Repeated tag")
        resolve(false);
      }
    });
  }

  /**
   * Tras un determinado tiempo, determinado numero lecturas u otra consideración,
   * esta función premite enviar los datos que se han ido añadiendo mediante addTag
   * Además, aquí se procesa otra información y estado del frigorífico
   *
   * tagBuffer es un array que contiene ya cada tag junto al id del producto y este existe en DB
   */
  processBufferToDB(buffer) {
    try {
      console.log("[BUFFER] Processing buffer ("+this.tagBuffer.length+")")

      // Las operaciones de escritura sobre fridge no están permitidas
      // esto se debe a que se modifican en onSnapshot y podría haber incongruencias en caso de error
      // si se modifican al mismo tiempo desde dos lados, por lo que se hace uso
      // de variables auxiliares y de merge
      let products = [...this.fridge.products];
      let untrackedProducts = [...this.fridge.untrackedProducts];

// 1. Se procesan todos los tags a añadir y se añaden
      this.tagBuffer.forEach(tagRegister => {
        let productExists = false;

        products.forEach(product => {
          if (product.id == tagRegister.productId) {
            // 1.1. Si se encuentra el tag, se actualiza su lastReadTime
            let hasCurrentTag = false;
            product.tags.forEach(t => {
              if (t.tag == tagRegister.tag) {
                t.lastReadTime = Date.now();
                hasCurrentTag = true;
              }
            });

            // Si no se encuentra el tag, se añade al producto
            if (!hasCurrentTag) {
              product.tags.push({tag: tagRegister.tag, lastReadTime: tagRegister.lastReadTime})
              console.log("[BUFFER_PROC] adding tag to product", tagRegister.tag)
            }

            productExists = true;
          }
        });

        // 1.2. Si el producto no se encuentra, se añade junto al tag
        if(!productExists){
          let newProduct = this.getProductById(tagRegister.productId);
          if (newProduct == null) {
            console.log("[BUFFER_PROC] The product doesn't exists");
          } else {
            console.log("[BUFFER_PROC] Adding new product to the fridge");
            //console.log("newProduct", newProduct)
            newProduct.tags = [{tag: tagRegister.tag, lastReadTime: tagRegister.lastReadTime}];
            newProduct.working = true;
            products.push(newProduct);
          }
        }

        // Se intenta obtener de untrackedProducts por si se hubiese puesto ahí
        // Si está, se elimina el tag asociado (el recolector eliminará el producto en 2.3)
        untrackedProducts.forEach((unPr) => {
          for(var j = unPr.tags.length-1; j>=0; j--){
            let unTag = unPr.tags[j];
            if(unTag.tag == tagRegister.tag) {
              unPr.tags.splice(j, 1);
              console.log("[BUFFER_PROC] Removing one untracked tag");
            }
          }
        });
      });


// 2. Se procesa el estado del frigorífico
      //  Recolector de basura: se comprueban los productos cuyo timestamp ya haya caducado
      //  Recolector de basura: se comprueban los untrackedProducts Sin tags
      //  En el campo working se incluye la fecha actual
      //  En el campo refill si se necesita hacer caso a algun producto
      for(var i = products.length-1; i>=0; i--){
        let product = products[i];

        // 2.1 Se eliminan los tags no utilizados
        for(var j = product.tags.length-1; j>=0; j--){
          let lastReadTime = product.tags[j].lastReadTime;
          if ( lastReadTime < Date.now() - (this.configurations.deleteTagThreshold*1000) ) {
            let removedTag = product.tags.splice(j, 1);
            console.log("[BUFFER_PROC] Removing one tag");

            // Cuando se elimina un tag de productos, se añade a untrackedProducts
            // para posteriormente poder hacer el checkout
            // 1. Se busca si existe y en ese caso se añade el tag
            let untrackedProductExists = false;
            untrackedProducts.forEach((unPr) => {
              if (unPr.id == product.id){
                untrackedProductExists = true;
                let untrackedTagExists = false;
                unPr.tags.forEach((unTag) => {
                  if (unTag.tag == removedTag.tag){
                    untrackedTagExists = true;
                  }
                });

                if(!untrackedTagExists) {
                  unPr.tags.push({...removedTag[0]});
                  console.log("[BUFFER_PROC] Adding one tag to untrackedProducts");
                }
              }
            });

            // 2. Si no existe, se añade el producto a untrackedProducts junto al tag
            if (!untrackedProductExists) {
              let newUntrackedProduct = {...product};
              newUntrackedProduct.tags = [];
              newUntrackedProduct.tags.push({...removedTag[0]})
              untrackedProducts.push(newUntrackedProduct);
              console.log("[BUFFER_PROC] Adding one product to untrackedProducts");
            }
          }
        }

        // 2.2 si el producto se queda sin tags, se elimina
        if (product.tags.length == 0) {
          products.splice(i, 1);
          console.log("[BUFFER_PROC] Removing one product from the fridge");
        }
      }

      // 2.3  Se realiza el mismo proceso que con products con untrackedProducts
      // eliminando untrackedProducts que se hayan quedado sin tags
      for(var i = untrackedProducts.length-1; i>=0; i--){
        let untrackedProduct = untrackedProducts[i];
        if (untrackedProduct.tags.length == 0) {
          untrackedProducts.splice(i, 1);
          console.log("[BUFFER_PROC] Removing one product from untrackedProducts");
        }
      }

      // 3. Se hace update en BD
      db.collection('fridges')
      .doc(fridgeConfig.id)
      .set({
        "products": products,
        "lastUpdate": Date.now(),
        "untrackedProducts": untrackedProducts
      }, {merge: true});

      // 4. Se limpia el buffer, dejando el sistema preparado para un nuevo despacho
      this.clearTagBuffer();
    } catch (err) {
      console.log(err);
    }
  }

  /**
   * Guarda todos los tags en la colección TagAssignation,
   * cada 10 segundos
   *
   */
  processBufferToTagsIdentificationDB(buffer) {
    try {
      console.log("[BUFFER] Processing buffer ("+this.tagBuffer.length+")")

      // 1. Se procesan todos los tags a añadir y se añaden
      this.tagBuffer.forEach(tagRegister => {

        db.collection('tagsAssignation')
        .doc(tagRegister.tag)
        .set(
          tagRegister
          , {merge: true});
      });

      // 2. Se limpia el buffer, dejando el sistema preparado para un nuevo despacho
      this.clearTagBuffer();
    } catch (err) {
      console.log(err);
    }
  }

  /**
   * Añade, o actualiza, el tag introducido como parámetro al registro en bd del frigorífico.
   *
   * @param {tag} tag Json de un tag
   */
  rawTagToDatabse(tag) {
    try {
      let frigoRef = db.collection('fridge').doc(fridgeConfig.id);
      let productDoc = frigoRef.collection('products').doc(tag);

      let setProduct = productDoc.set({
        'tag': tag,
        'lastRead': new Date()
      }, {merge: true});
    } catch (err) {
      console.log(err);
    }
  }

  /*
   * Register un frigorífico en la base de datos, o actualiza su contenido.
   */
  static registerFridge() {
    try {
      let frigoRef = db.collection('frigo').doc(fridgeConfig.id);
      let setProduct = frigoRef.set({
        'id': fridgeConfig.id,
        'name': 'new',
        'lastUpdate': Date.now()
      }, {merge: true});
    } catch (err) {
      console.log(err);
    }
  }

  sleep(ms) {
    return new Promise((resolve) => {
      setTimeout(resolve, ms);
    });
  }

}

module.exports = FridgeModule_Firebase;
