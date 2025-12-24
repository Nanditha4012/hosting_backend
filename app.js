const express = require("express");
const app = express();
const cors=require("cors");
const mongoose=require("mongoose")
const bcrypt=require("bcrypt")
const jwt=require("jsonwebtoken")
const dotenv=require('dotenv')
const {rateLimit}=require('express-rate-limit')
//configure the packet
dotenv.config()
const secretkey=process.env.secretkey
const port=process.env.port

const limiter = rateLimit({
	windowMs: 15 * 60 * 1000, // 15 minutes
	limit: 100, // Limit each IP to 100 requests per `window` (here, per 15 minutes).
	standardHeaders: 'draft-8', // draft-6: `RateLimit-*` headers; draft-7 & draft-8: combined `RateLimit` header
	legacyHeaders: false, // Disable the `X-RateLimit-*` headers.
	ipv6Subnet: 56, // Set to 60 or 64 to be less aggressive, or 52 or 48 to be more aggressive
	// store: ... , // Redis, Memcached, etc. See below.
})
app.use(limiter)
app.use(express.json()) //middleware 
app.use(cors())

// API1 - health checkup
app.get('/state', (req, res) => {
  res.json({
    message: "server is running"
  });
});

//connecting mongoDB
async function connection(){
    await mongoose.connect(process.env.mongodburl)
}

//Create schema for table product
const productschema= new mongoose.Schema({
    title:{type:String,required:true},
    price:{type:Number,required:true},
    image:{type:String,required:true},
    rating:{type:Number,required:true}
})

//creating a product table
const productmodel=mongoose.model("products",productschema);

app.post('/products',async (req,res)=>{ 
    try{
        const{title,price,image,rating}=req.body
        let productdata=await productmodel.create({title,price,image,rating})
        res.status(201).json({      //status set using status(201)
            message:"product uploaded in db"
        })
    }
    catch(error){
        res.json({
            message:error.message
        })
    }
})

//api-s\fetch all the products from db
app.get('/products',async(req,res)=>{
    try{
        let Allproducts=await productmodel.find()
        res.status(200).json(Allproducts)
    }
    catch(error){
        res.json({
            message:error.message
        })
    }
})

app.get('/details', (req, res) => {
  const age = req.query.age;
  const name = req.query.name;
  res.json({ message: `user age is ${age} and location is ${name}` });
});

app.delete('/products/:id', async (req, res) => {
  try {
    const id = req.params.id;
    const deletedItem = await productmodel.findByIdAndDelete(id);
    
    if (!deletedItem) {
      return res.status(404).json({ message: 'Item not found' });
    }

    res.status(200).json({
      message: `Item with id ${id} is deleted successfully`
    });
  } catch (error) {
    res.status(500).json({
      message: error.message
    });
  }
});


//--------- USERS REGISTRATION --------
// creating scheme of users
const userschema= new mongoose.Schema({
    username:{type:String,required:true},
    password:{type:String,required:true},
    email:{type:String,required:true,unique:true}
})
const usermodel=mongoose.model("user",userschema);  //table is called as collection

//API for registration process
//adding the checking the user name
app.post('/register',async(req,res)=>{
    try {
        const {username,password,email}=req.body;
        let checkUser=await usermodel.findOne({username:username})
        if(checkUser)
        {
            return res.json({
                message:"User already exist"
            })
        }
        let hashpassward=await bcrypt.hash(password,10);
        await usermodel.create({username,password:hashpassward,email})
        res.status(201).json({
            message:"Registration successfull"
        })
    } catch (error) {
        res.json({
            message:error.message
        })
    }
    
})

//fetching all the user
app.get('/register',async(req,res)=>{
    try {
        let userdetail= await usermodel.find()
        res.status(200).json(userdetail)
    } catch (error) {
        res.json({
            message:"Error occur"
        })
    }
})

//how can i implement the login credential
//s1-fetch the details from database
//s2- compare password and user name
//s3- if doest no match return message else generate a json web token
//s4 - taken will send to frontend
app.post('/login',async(req,res)=>{
    try{
        const{username,password}=req.body;
        let checkuser=await usermodel.findOne({username:username})
        if(!checkuser)
        {
            return res.status(403).json({
                message:"user not found"
            })
        }
        let finalUser=await bcrypt.compare(password,checkuser.password)
        if(!finalUser){
            return res.status(403).json({message:"Invalid username or password"})
        }
        //generate token if authenticatio is successful
        //sign() is used create jw token
        let payload={username:username};
        let token= await jwt.sign(payload,secretkey,{expiresIn:"1hr"})
        if(!token){
            return res.json({message:"token invalid"})
        }
        res.status(201).json({message:"Login is succesfull",token})
    }
    catch(error){
        res.json({message:error.message});
    }
})

//deleting 
app.delete('/register/:email',async(req,res)=>{
    //get user email
    try{
    const userEmail=req.params.email;
    const update=await usermodel.findOneAndDelete({email:userEmail});
    if(!update)
    {
        return res.json({
            message:"user not found"
        })
    }
    res.json({
        message:"User deleted",
        updateuser:update
    })
    }catch(error){
        message:error.message
    }
})

//update user by taking email
app.put('/register/:email',async(req,res)=>{
    //get user email
    try{
    const userEmail=req.params.email;
    const update=await usermodel.findOneAndUpdate({email:userEmail},{username:"nandu"},{new:true});
    if(!update)
    {
        return res.json({
            message:"user not found"
        })
    }
    res.json({
        message:"Update succesfull",
        updateuser:update
    })
    }catch(error){
        message:error.message
    }
})

//hashing part
// const hashing=async(password)=>{
//     return await bcrypt.hash(password,10)
// }

app.listen(port, () => {
  console.log(`Server is running on http://localhost/${port}`);
  connection();
  console.log("DB connected");
});


