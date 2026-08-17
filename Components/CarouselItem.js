import React, { useState, useEffect } from "react";
import { Dimensions, Image } from "react-native";

const screenWidth= Dimensions.get('window').width;

const CarouselItem= React.memo(({uri})=>{
    const[imgHeight, setImgHeight] = useState(320);

    useEffect(()=>{
        if(!uri) return;
        Image.getSize(uri, (width, height)=>{
            const ratio= screenWidth/ width;
            setImgHeight(height * ratio);
        }, ()=> {
            setImgHeight(320); // default height if image fails to load
        });
    }, [uri]);

    return (
        <Image 
            source={{uri}}
            style={{width: screenWidth, height: imgHeight}}
            resizeMode="cover"
        />
    )
});

export default CarouselItem;